import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
const source=readFileSync(new URL('../server/aiGateway.ts',import.meta.url),'utf8').replace('export default async function guardedAiProxy','async function guardedAiProxy');
const routes=[
 ['openai','api/ai/openai/[...path].ts'],
 ['claude','api/ai/anthropic/[...path].ts'],
 ['gemini','api/ai/gemini/[...path].ts'],
 ['openai','api/ai/openai-chat.ts'],
 ['claude','api/ai/anthropic-messages.ts'],
 ['gemini','api/ai/gemini-vision.ts'],
 ['openai','api/ai/openai/v1/chat/completions.ts'],
 ['claude','api/ai/anthropic/v1/messages.ts'],
 ['gemini','api/ai/gemini/v1beta/models/gemini-2.5-flash:generateContent.ts']
];
for(const [provider,path] of routes){
 test('Self-contained guarded entrypoint: '+path,()=>{
  const actual=readFileSync(new URL('../'+path,import.meta.url),'utf8');
  assert.equal(actual,"// GENERATED from server/aiGateway.ts; do not edit directly.\n"+source+"\nexport default async function handler(req:IncomingMessage & {url?:string;body?:unknown},res:ServerResponse){return guardedAiProxy('"+provider+"',req,res)}\n");
  assert.doesNotMatch(actual,/import\s+(?!type\b)[\s\S]*?from\s+['"]\.\.?\//);
 });
}
test('Health endpoint requires authentication and no upstream AI calls',()=>{
 const src=readFileSync(new URL('../api/ai/health.ts',import.meta.url),'utf8');
 assert.match(src,/auth\.getUser/);assert.match(src,/user_profiles/);assert.doesNotMatch(src,/api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com/);
});
