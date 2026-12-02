import pptxgen from "pptxgenjs";
import { Document, Packer, Paragraph, TextRun } from "docx";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";

export async function generatePPTX(filename: string, content: string) {
  const pres = new pptxgen();
  
  // Basic parsing of content - in a real app, this would be more sophisticated
  // For now, we'll split by double newline as slides
  const slides = content.split('\n\n');
  
  slides.forEach(slideContent => {
    const slide = pres.addSlide();
    const lines = slideContent.split('\n');
    const title = lines[0];
    const body = lines.slice(1).join('\n');
    
    slide.addText(title, { x: 1, y: 1, w: '80%', h: 1, fontSize: 24, bold: true, color: '363636' });
    slide.addText(body, { x: 1, y: 2, w: '80%', h: 3, fontSize: 16, color: '666666' });
  });
  
  const blob = await pres.write({ outputType: 'blob' });
  saveAs(blob as Blob, filename.endsWith('.pptx') ? filename : `${filename}.pptx`);
}

export async function generateDOCX(filename: string, content: string) {
  const doc = new Document({
    sections: [{
      properties: {},
      children: content.split('\n').map(line => 
        new Paragraph({
          children: [new TextRun(line)],
        })
      ),
    }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, filename.endsWith('.docx') ? filename : `${filename}.docx`);
}

export async function generateXLSX(filename: string, content: string) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Sheet 1');
  
  // Basic CSV-like parsing if content looks like it
  const rows = content.split('\n');
  rows.forEach((row, i) => {
    const cells = row.split(',').map(c => c.trim());
    worksheet.getRow(i + 1).values = cells;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  saveAs(blob, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}
