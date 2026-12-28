// Only the four byte-for-byte verified public original PDFs are mapped.
// Keep historical or missing-file URLs untouched.
const oldBase="https://xudhjwojgxblbsebkzso.supabase.co/storage/v1/object/public/study-pdfs/d2821525-d8d5-4448-bc5e-55a9ad7f0f64/";
const newBase="https://www.8apdf.me/assets/study-pdfs/d2821525-d8d5-4448-bc5e-55a9ad7f0f64/";
const migrated=new Set(["17896330-30fb-4ff1-a205-cd1f4a806b6b.pdf","afe49c4e-fa54-4b83-be70-9aa54f8250bb.pdf","aa9218ae-24ae-4845-b441-c24ca9c61790.pdf","d895772b-37be-421a-b28d-2fd55951147b.pdf"]);
export function staticPdfUrl(value){
 if(typeof value!=='string'||!value.startsWith(oldBase))return value;
 const suffix=value.slice(oldBase.length),name=suffix.split('#')[0];
 return migrated.has(name)?newBase+suffix:value;
}
