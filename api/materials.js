import {handler} from './_catalogue.js';
import {publicStudyIndex} from './_public-study-index.js';
export default async (req,res)=>{if(!await publicStudyIndex(req,res,'materials'))return handler(req,res,'materials');};
