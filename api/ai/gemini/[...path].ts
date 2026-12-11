import type {IncomingMessage,ServerResponse} from 'node:http';
import guardedAiProxy from '../../../server/aiGateway.js';
export default function handler(req:IncomingMessage & {url?:string;body?:unknown},res:ServerResponse){return guardedAiProxy('gemini',req,res)}
