import {handler} from './_catalogue.js';
import {publicStudyIndex} from './_public-study-index.js';
export default async (req,res)=>{if(!await publicStudyIndex(req,res,'announcements'))return handler(req,res,'announcements');};
