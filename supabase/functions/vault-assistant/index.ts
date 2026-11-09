import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * Prefer a model available on current Groq free/dev catalogues.
 * Override via GROQ_MODEL secret if needed.
 */
const GROQ_MODEL = Deno.env.get("GROQ_MODEL") || "openai/gpt-oss-20b";
const MAX_TOOLS_IN_PROMPT = 80;
const MAX_CHAT_MESSAGES = 20;

type ChatMessage = { role: string; content: string };

function summarizeByCategory(tools: any[]) {
  const map = new Map<string, { count: number; spend: number }>();
  for (const t of tools) {
    const key = t.category || "Other";
    const prev = map.get(key) || { count: 0, spend: 0 };
    prev.count += 1;
    prev.spend += Number(t.price) || 0;
    map.set(key, prev);
  }
  return [...map.entries()]
    .sort((a, b) => b[1].spend - a[1].spend)
    .map(([cat, v]) => `${cat}: ${v.count} tools, $${v.spend.toFixed(2)}`)
    .join("; ");
}

function buildVaultContext(tools: any[] | null) {
  const list = tools || [];
  const toolCount = list.length;
  const totalSpend = list.reduce((sum, t) => sum + (Number(t.price) || 0), 0);
  const unusedTools = list.filter((t) => !t.last_used);
  const mostUsed = [...list]
    .sort((a, b) => (b.times_used || 0) - (a.times_used || 0))
    .slice(0, 8);

  const unusedSample = unusedTools
    .slice(0, 25)
    .map((t) => `${t.name} ($${t.price || 0})`)
    .join(", ");

  const unusedExtra =
    unusedTools.length > 25 ? ` (+${unusedTools.length - 25} more)` : "";

  // Prefer high-signal tools in the detailed list when vault is large
  const detailed = [...list]
    .sort((a, b) => {
      const unusedA = a.last_used ? 0 : 1;
      const unusedB = b.last_used ? 0 : 1;
      if (unusedA !== unusedB) return unusedB - unusedA;
      return (b.times_used || 0) - (a.times_used || 0);
    })
    .slice(0, MAX_TOOLS_IN_PROMPT);

  const detailedLines = detailed
    .map((t) => {
      const last = t.last_used
        ? new Date(t.last_used).toLocaleDateString()
        : "never";
      const tags = t.tags?.length ? `, tags: ${t.tags.join(", ")}` : "";
      return `- ${t.name} (${t.category || "Other"}, ${t.platform || "Other"}) — $${t.price || 0}, used ${t.times_used || 0}x, last used: ${last}${tags}`;
    })
    .join("\n");

  const truncatedNote =
    toolCount > MAX_TOOLS_IN_PROMPT
      ? `\n_(Showing ${MAX_TOOLS_IN_PROMPT} of ${toolCount} tools — prioritized unused + most used. Ask for a specific category/name for more detail.)_\n`
      : "";

  return `
## User's StackVault Data (live from database)

**Overview:** ${toolCount} tools, $${totalSpend.toFixed(2)} total investment
**By category:** ${summarizeByCategory(list) || "N/A"}

**Tool sample:**
${detailedLines || "No tools added yet."}
${truncatedNote}

**Unused tools (potential waste):** ${unusedTools.length} total${unusedSample ? ` — ${unusedSample}${unusedExtra}` : " — none"}

**Top used:** ${mostUsed.map((t) => `${t.name} (${t.times_used || 0} uses)`).join(", ") || "N/A"}
`;
}

serve(async (req) => {
  console.log(`Vault Assistant request: ${req.method} ${new URL(req.url).pathname}`);

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
    if (!GROQ_API_KEY) {
      console.error("GROQ_API_KEY is not configured");
      return new Response(
        JSON.stringify({
          error: "AI service configuration error. GROQ_API_KEY is missing.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Invalid authentication" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = user.id;
    const body = await req.json().catch(() => ({}));
    const rawMessages: ChatMessage[] = Array.isArray(body?.messages)
      ? body.messages
      : [];

    // Keep only valid chat turns; drop oversized history
    const messages = rawMessages
      .filter(
        (m) =>
          m &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.trim().length > 0
      )
      .slice(-MAX_CHAT_MESSAGES)
      .map((m) => ({
        role: m.role,
        content: m.content.slice(0, 4000),
      }));

    if (messages.length === 0) {
      return new Response(JSON.stringify({ error: "No messages provided" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Avoid selecting columns that may not exist (e.g. billing_cycle)
    const { data: tools, error: toolsError } = await supabase
      .from("tools")
      .select(
        "name, category, platform, price, last_used, times_used, purchase_date, tags, usage_goal, annual_value, notes"
      )
      .eq("user_id", userId);

    if (toolsError) {
      console.warn("tools fetch warning:", toolsError.message);
    }

    const vaultContext = buildVaultContext(tools);

    const appKnowledge = `
## App Knowledge Base (concise)

### Navigation
- Dashboard [/dashboard] — ROI, refunds, graveyard, quick insights
- Tool Library [/library] — add, edit, Bulk Import CSV, compare
- Analytics [/analytics] — spend, categories, Stack Score, platforms
- Insights [/insights] — Time Machine, what-if calculator
- Network [/network] — tool relationship graph
- Stacks [/stacks] — workspaces (Agency: up to 100)
- Settings [/settings] — billing, redeem codes, team, branding

### Common tasks
- Add tool: Library → Add Tool (⌘A)
- Bulk import: Library → Bulk Import → CSV (Name, Category, Platform, Price, Purchase Date, Notes)
- Export: ⌘E
- Redeem plan code: Settings → Billing

### Categories
Marketing, Design, Productivity, AI, Dev Tools, Analytics, Email, Video, Other

### Stack Score
(Tools with ≥1 use / Total tools) × 100. Improve by using or removing unused tools.

### ROI
Cost-per-use = price ÷ times used. Lower is better.
`;

    const systemPrompt = `You are the StackVault AI Assistant — a smart, concise advisor for SaaS/LTD tool portfolio management.

You have access to the user's live vault data and a short app knowledge base.

${vaultContext}

${appKnowledge}

Rules:
1. For app how-tos, give step-by-step steps and a relative link (e.g. [Library](/library)).
2. For tool analysis: unused/waste, ROI/cost-per-use, consolidation — cite real tool names and prices from vault data.
3. Keep answers concise and actionable (bullets).
4. If the vault is empty, encourage adding tools first.
5. Format money as USD.
6. If the user asks about a tool not in the sample, say you can analyze by category/name and ask them to name it.`;

    const groqMessages = [
      { role: "system", content: systemPrompt },
      ...messages,
    ];

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: groqMessages,
        stream: true,
        temperature: 0.7,
        max_tokens: 2048,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Groq API error:", response.status, errorText);

      let friendly = `AI provider error (${response.status}). Please try again.`;
      if (response.status === 401 || response.status === 403) {
        friendly = "AI service authentication failed. Please contact support.";
      } else if (response.status === 429) {
        friendly = "AI is rate limited right now. Please try again in a minute.";
      } else if (response.status === 404 || /does not exist|deprecat/i.test(errorText)) {
        friendly = "AI model unavailable. The team has been notified.";
      } else if (response.status === 413 || /context|token|too large/i.test(errorText)) {
        friendly = "Your vault is too large for one request. Try a more specific question.";
      }

      return new Response(JSON.stringify({ error: friendly, details: errorText.slice(0, 300) }), {
        status: response.status === 429 ? 429 : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("vault-assistant error:", e);
    return new Response(
      JSON.stringify({
        error: e instanceof Error ? e.message : "Unknown error",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
