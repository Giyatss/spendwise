// Setelah backend di-deploy, ganti GANTI-URL-BACKEND dengan domain backend Anda
const lokal = ["localhost", "127.0.0.1"].includes(location.hostname);
window.API_BASE = lokal
  ? "http://localhost:5000/api/v1"
  : "https://spendwise-api-kel3.vercel.app/api/v1";
