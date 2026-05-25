import bcryptjs from "bcryptjs";

const pwd = process.argv[2] || "";
console.log(bcrypt.hashSync(pwd, 10));
