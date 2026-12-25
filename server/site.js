// Sends the built site (the files from "npm run build") to the browser.
// While developing, "npm run dev" does this and this file is not used.

import express from 'express';

const DIST = import.meta.dirname + '/../dist';

export default express.static(DIST);
