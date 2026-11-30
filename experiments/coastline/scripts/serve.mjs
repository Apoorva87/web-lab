// Keep the old entry point working; the combined server supplies both destinations.
import '../../../scripts/serve-journey.mjs';
import {buildJourney} from '../../../scripts/build-journey.mjs';
import {createPreviewServer} from '../../../scripts/serve-journey.mjs';
await buildJourney();
const server=createPreviewServer(undefined,'coastline');
server.listen(Number(process.env.PORT||8799),'127.0.0.1',()=>console.log(`Coastline: http://127.0.0.1:${server.address().port}/coastline/`));
