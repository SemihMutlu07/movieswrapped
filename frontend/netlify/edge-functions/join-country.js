// Sets mw_country on the /join document from Netlify's edge geo lookup.
// The cookie is readable by the page (the signup POST goes to Render, so the
// browser has to send the code itself). No IP is written anywhere.
// Registered from netlify.toml. Not HttpOnly, SameSite=Lax, one day.

export default async (_request, context) => {
  const response = await context.next();
  const country = context.geo && context.geo.country;
  const raw = typeof country === 'string' ? country : country && country.code;
  const code = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1' || code === 'A1') {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.append('Set-Cookie', `mw_country=${code}; Path=/; Max-Age=86400; SameSite=Lax; Secure`);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
