import app from './app.js';
import { assertAuthConfig } from './config/auth.config.js';
import { syncUserTypes } from './models/userTypeModel.js';

assertAuthConfig(); // fails fast on a bad auth.config.js or missing JWT_SECRET
await syncUserTypes(); // keep the user_types table in step with the config file

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
