export default {
  async email(message, env, ctx) {
    const to = message.to; // e.g. random123@yukaareum.com
    const from = message.from;
    const subject = message.headers.get("subject") || "";
    const rawBody = await new Response(message.raw).text();

    // Extract email body (plain text or HTML stripped)
    let body = rawBody;
    const htmlMatch = rawBody.match(/Content-Type: text\/html[\s\S]*?\r\n\r\n([\s\S]*?)(?:\r\n--|\r\n\.\r\n|$)/i);
    const plainMatch = rawBody.match(/Content-Type: text\/plain[\s\S]*?\r\n\r\n([\s\S]*?)(?:\r\n--|\r\n\.\r\n|$)/i);
    if (plainMatch) body = plainMatch[1].trim();
    else if (htmlMatch) body = htmlMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

    // Extract OTP code (4-8 digit numbers)
    const otpMatch = body.match(/\b(\d{4,8})\b/);
    const otp = otpMatch ? otpMatch[1] : null;

    // Store in KV
    const key = to.toLowerCase();
    const entry = {
      from,
      subject,
      body: body.substring(0, 2000), // limit body size
      otp,
      receivedAt: new Date().toISOString(),
    };

    // Append to existing inbox (KV stores as JSON array)
    let inbox = [];
    try {
      const existing = await env.TEMP_MAIL.get(key, { type: "json" });
      if (existing && Array.isArray(existing)) inbox = existing;
    } catch (e) {}

    inbox.push(entry);

    // Keep only last 50 messages per address
    if (inbox.length > 50) inbox = inbox.slice(-50);

    await env.TEMP_MAIL.put(key, JSON.stringify(inbox), { expirationTtl: 86400 }); // 24h TTL

    console.log(`Stored email for ${from} → ${to} | OTP: ${otp}`);
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // CORS headers
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Content-Type": "application/json",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // GET /inbox/{email_prefix} — get all emails for an address
    // e.g. /inbox/abc123 → checks abc123@yukaareum.com
    if (path.startsWith("/inbox/")) {
      const prefix = path.replace("/inbox/", "").toLowerCase();
      const fullEmail = prefix.includes("@") ? prefix : `${prefix}@yukaareum.com`;

      let inbox = [];
      try {
        const data = await env.TEMP_MAIL.get(fullEmail, { type: "json" });
        if (data && Array.isArray(data)) inbox = data;
      } catch (e) {}

      return Response.json({ email: fullEmail, count: inbox.length, messages: inbox }, { headers: corsHeaders });
    }

    // GET /otp/{email_prefix} — get latest OTP only
    if (path.startsWith("/otp/")) {
      const prefix = path.replace("/otp/", "").toLowerCase();
      const fullEmail = prefix.includes("@") ? prefix : `${prefix}@yukaareum.com`;

      let inbox = [];
      try {
        const data = await env.TEMP_MAIL.get(fullEmail, { type: "json" });
        if (data && Array.isArray(data)) inbox = data;
      } catch (e) {}

      const latest = inbox[inbox.length - 1];
      return Response.json({
        email: fullEmail,
        otp: latest?.otp || null,
        subject: latest?.subject || null,
        receivedAt: latest?.receivedAt || null,
      }, { headers: corsHeaders });
    }

    // GET /random — generate random email address
    if (path === "/random") {
      const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
      let random = "";
      for (let i = 0; i < 12; i++) random += chars[Math.floor(Math.random() * chars.length)];
      return Response.json({ email: `${random}@yukaareum.com` }, { headers: corsHeaders });
    }

    // GET / — health check
    return Response.json({
      status: "ok",
      domain: "yukaareum.com",
      endpoints: {
        random: "/random",
        inbox: "/inbox/{email_prefix}",
        otp: "/otp/{email_prefix}",
      },
    }, { headers: corsHeaders });
  },
};
