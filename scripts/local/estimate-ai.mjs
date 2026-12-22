import {estimateUsage} from '../../src/v1/ai-usage-calculator.js';
console.log(JSON.stringify(['minimum','normal','heavy'].map(mode=>estimateUsage({mode})),null,2));
