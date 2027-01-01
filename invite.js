// The invitation page. The code stands behind the # of the link, so it never reaches the server.
const german = document.documentElement.lang === "de";
const code = location.hash.slice(1).toUpperCase();

// The app sends everybody to the German page. Whoever switches the language by hand stays there.
if (german && !navigator.language.startsWith("de") && !document.referrer.startsWith(location.origin)) {
  location.replace("/invite/" + location.hash);
}

if (/^[A-Z0-9]{6}$/.test(code)) {
  for (const spot of document.querySelectorAll("[data-code]")) spot.textContent = code;
  document.querySelector("#open").href = "gogym://einladen?c=" + code;
  document.body.classList.add("invited");
}
for (const link of document.querySelectorAll("header a[hreflang]")) link.hash = location.hash;
