// ToyyibPay tidak lagi digunakan. Bayaran online kini melalui fungsi "bayarcash".
Deno.serve(() => new Response(JSON.stringify({ error: "ToyyibPay tidak lagi digunakan. Sila muat semula halaman." }), { status: 410, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }));
