import fs from "fs";
import path from "path";
import dotenv from "dotenv";



const serverDir = path.join(__dirname, "..");
const envPath = path.join(serverDir, ".env");

let loadedFrom = null;
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
  loadedFrom = ".env";

} else {
  dotenv.config();
  console.warn("[config] No server/.env — DB_* variables may be unset.");
}

export { envPath, loadedFrom };
