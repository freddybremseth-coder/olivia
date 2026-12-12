import {authorize,providers,readJson,validateDocument,referenceImage,validImageMime,meteredFetch,GatewayError,errorStatus,errorMessage,type Context} from '../_shared/oliviaAiControl.ts';
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function requiredEnv(...names: string[]) {
  for (const name of names) {
    const v = Deno.env.get(name);
    if (v) return v;
  }
  throw new Error(`Missing AI secret: ${names.join(" or ")}`);
}

function extractJson(text: string) {
  const clean = String(text || "").trim()
    .replace(/^\`\`\`json\s*/i, "")
    .replace(/\`\`\`$/i, "")
    .trim();
  try { return JSON.parse(clean); } catch {}
  const match = clean.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("AI returned no JSON object");
  return JSON.parse(match[0]);
}

const prompt = `Analyser dette bilaget for Doña Anna olivengård i Biar, Alicante.
Det kan være kvittering, leverandørfaktura eller faktura for arbeid/tjenester.
Returner KUN gyldig JSON:
{
  "vendor": "leverandør/person",
  "date": "YYYY-MM-DD",
  "totalAmount": 0,
  "currency": "EUR",
  "category": "innhøsting|beskjæring|nye_planter|trefelling|sprøyting|vann|gjødsel|forsikring|vedlikehold|administrasjon|transport|emballasje|annet",
  "description": "kort norsk beskrivelse",
  "invoiceNumber": "",
  "taxAmount": 0,
  "netAmount": 0,
  "paymentMethod": "",
  "workerName": "",
  "workHours": 0,
  "unitRate": 0,
  "scope": "farm",
  "items": [{"name":"","quantity":1,"unit":"","unitPrice":0,"amount":0}],
  "confidence": 0.0,
  "note": ""
}
Regler:
- totalAmount = beløpet som faktisk skal betales, normalt inkl. IVA.
- EUR som standard hvis valuta ikke er tydelig og dokumentet er fra Spania.
- For arbeid/tjeneste: hent navn, timer/dager og sats når det står.
- Kategoriser som gårdsdrift, ikke privat husholdning.
- Ikke gjett felter som ikke finnes.
- scope "farm" dersom bestemt parsell ikke kan identifiseres.
- confidence 0-1.`;

async function callGemini(ctx:Context, fileB64: string, mimeType: string) {
  const key = requiredEnv("FAMILYHUB_GEMINI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY");
  const res = await meteredFetch(ctx,'gemini',
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [
            { inlineData: { mimeType, data: fileB64 } },
            { text: prompt },
          ],
        }],
        generationConfig: { responseMimeType: "application/json", temperature: 0, maxOutputTokens: 2500 },
      }),
    },
  );
  const text = await res.text();
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${text.slice(0,500)}`);
  const data = JSON.parse(text);
  const out = data?.candidates?.[0]?.content?.parts?.filter((p:any)=>!p.thought).map((p:any)=>p.text||"").join("\n") || "";
  return extractJson(out);
}

async function callClaude(ctx:Context, fileB64: string, mimeType: string) {
  const key = requiredEnv("FAMILYHUB_CLAUDE_API_KEY", "ANTHROPIC_API_KEY", "CLAUDE_API_KEY");
  const content = mimeType === "application/pdf"
    ? [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: fileB64 } },
        { type: "text", text: prompt },
      ]
    : [
        { type: "image", source: { type: "base64", media_type: mimeType || "image/jpeg", data: fileB64 } },
        { type: "text", text: prompt },
      ];
  const models = ['claude-sonnet-5-5'];
  let last = "";
  for (const model of models) {
    const res = await meteredFetch(ctx,'claude',"https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({ model, max_tokens: 2500, thinking:{type:'between_tools'},output_config:{effort:'low'}, messages: [{ role: "user", content }] }),
    });
    const text = await res.text();
    if (res.ok) {
      const data = JSON.parse(text);
      const out = Array.isArray(data?.content) ? data.content.filter((p:any)=>p.type==="text").map((p:any)=>p.text||"").join("\n") : "";
      return extractJson(out);
    }
    last = `Claude ${model} ${res.status}: ${text.slice(0,500)}`;
    if (res.status !== 404) break;
  }
  throw new Error(last || "Claude failed");
}

async function callOpenAI(ctx:Context,fileB64:string|null,mimeType:string|null,textInput:string|null){
 const key=requiredEnv('FAMILYHUB_OPENAI_API_KEY','OPENAI_API_KEY');
 if(fileB64&&mimeType==='application/pdf')throw new GatewayError(422,'PDF krever Claude eller eksplisitt Gemini i denne skanneren');
 const content:any[]=[];
 if(fileB64&&mimeType)content.push({type:'image_url',image_url:{url:'data:'+mimeType+';base64,'+fileB64}});
 if(textInput)content.push({type:'text',text:'KILDETEKST:\n'+textInput});
 content.push({type:'text',text:prompt});
 const res=await meteredFetch(ctx,'openai','https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({model:'gpt-6-luna',max_completion_tokens:2500,reasoning_effort:'none',response_format:{type:'json_object'},messages:[{role:'user',content}]})});
 if(!res.ok)throw new GatewayError(res.status,'OpenAI utilgjengelig');
 const data=await res.json();return extractJson(data?.choices?.[0]?.message?.content||'');
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "POST only" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const ctx=await authorize(req,'olivia-expense-scan');
    const body = await readJson(req);
    const fileB64 = String(body?.file || "");
    const mimeType = String(body?.mimeType || "application/octet-stream");
    if (!fileB64) throw new Error("Missing file");

    validateDocument(fileB64,mimeType);
    const order=providers(body.aiMode,mimeType==='application/pdf'?['claude','gemini']:['openai','claude','gemini'],mimeType==='application/pdf');
    const errors:string[]=[];
    for(const provider of order){
      try{
        const result=provider==='openai'?await callOpenAI(ctx,fileB64,mimeType,null):provider==='claude'?await callClaude(ctx,fileB64,mimeType):await callGemini(ctx,fileB64,mimeType);
        return new Response(JSON.stringify({provider,result}),{headers:{...corsHeaders,'Content-Type':'application/json'}});
      }catch(e){errors.push(provider+': '+errorMessage(e))}
    }
    return new Response(JSON.stringify({error:'AI scan failed',details:errors}),{status:502,headers:{...corsHeaders,'Content-Type':'application/json'}});
  } catch (e) {
    return new Response(JSON.stringify({ error: errorMessage(e) }), { status: errorStatus(e), headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
