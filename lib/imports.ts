import ExcelJS from 'exceljs';
import {createHash,randomUUID} from 'node:crypto';import {ImportJob,StagedRow} from './domain';
const months:Record<string,number>={NOVEMBER:11,NOWEMBER:11,DECEMBER:12,JANUARY:1,FEBRUARY:2,MARCH:3};
function cellValue(cell:ExcelJS.Cell):string|number|null{
 const v=cell.value;if(v==null)return null;if(v instanceof Date)return v.toISOString();
 if(typeof v==='number'||typeof v==='string')return v;
 if(typeof v==='object'&&'formula' in v)return '='+v.formula+' [cached: '+String(v.result??'unavailable')+']';
 if(typeof v==='object'&&'richText' in v)return v.richText.map(x=>x.text).join('');
 return cell.text;
}
export async function stageWorkbook(file:File,actorId:string):Promise<ImportJob>{
 if(!file.name.toLowerCase().endsWith('.xlsx')||file.size>8*1024*1024||file.size===0)throw new Error('Upload an .xlsx workbook smaller than 8 MB.');
 const bytes=Buffer.from(await file.arrayBuffer());const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(bytes as never);
 if(workbook.worksheets.length>60)throw new Error('Workbook exceeds 60 sheets.');
 const rows:StagedRow[]=[];
 for(const sheet of workbook.worksheets){
  if(sheet.rowCount>15000||sheet.columnCount>100)throw new Error('Worksheet exceeds allowed dimensions.');
  sheet.eachRow({includeEmpty:false},(row,rowNumber)=>{
   const cells=Array.from({length:Math.min(sheet.columnCount,40)},(_,i)=>cellValue(row.getCell(i+1)));if(cells.every(x=>x==null||x===''))return;
   const flags:string[]=[];const template=sheet.name==='Fuel Purchase Order';
   const kind=template?'Legacy template':rowNumber<=6?'Header / context':file.name.toLowerCase().includes('approved')?'Purchase order candidate':rowNumber>5?'Account review':'Context';
   if(template)flags.push('Legacy template: exclude from posting');
   if(kind==='Account review'){
    const master=file.name.toLowerCase().includes('master');
    for(const i of [0,master?7:5]){
     const v=row.getCell(i+1).value;
     if(v instanceof Date&&months[sheet.name]&&v.getUTCMonth()+1!==months[sheet.name])flags.push('Date conflicts with worksheet month (column '+(i+1)+')');
     if(typeof v==='string'&&v.trim())flags.push('Text date: verify original format (column '+(i+1)+')');
    }
    if(!master&&typeof cells[7]==='string'&&/\d/.test(cells[7]))flags.push('Mixed quantity/unit: normalise manually');
    if(typeof cells[11]==='string'&&/master|guest meals|staff meals|h\/o|transfer|collection/i.test(cells[11]))flags.push('Possible source/transfer: match counterpart');
   }
   if(cells.some(c=>typeof c==='string'&&c.startsWith('=')))flags.push('Formula: compare cached result and source');
   if(rows.length>=30000)throw new Error('Too many non-empty rows; split workbook.');
   rows.push({sheet:sheet.name,row:rowNumber,cells,flags,kind});
  });
 }
 if(Buffer.byteLength(JSON.stringify(rows))>10*1024*1024)throw new Error('Staged rows exceed 10 MB; split the workbook.');
 return {id:randomUUID(),filename:file.name,hash:createHash('sha256').update(bytes).digest('hex'),date:new Date().toISOString(),status:'Review required',rows,createdBy:actorId};
}
