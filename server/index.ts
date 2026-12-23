import { createHost } from './host.js';
const port = Number(process.env.PORT || 2567);
const host = createHost();
await host.listen(port, '0.0.0.0');
console.log(`Wild Cover • http://localhost:${port}`);
