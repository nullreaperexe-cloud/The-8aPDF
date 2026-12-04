let pending;
export function loadFinderTraining(){if(!pending){pending=fetch('/data/ai-finder-training.json?v=offline-20261029',{cache:'force-cache'}).then(r=>r.ok?r.json():null).catch(()=>null);}return pending;}
