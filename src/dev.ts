import { createAppServer } from "./server.ts";

const port = Number(process.env.PORT ?? 3000);

createAppServer().listen(port, "0.0.0.0", () => {
  console.log(`Development server listening on port ${port}`);
});
