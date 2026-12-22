/**
 * scripts/course-sections.ts — parser puro del cuerpo importado de cursos a
 * campos estructurados del CMS: presentación, temario, destinatarios,
 * objetivos y modalidades (más palabras clave).
 *
 * Los 302 cuerpos vienen del WordPress de origen como texto plano con un H1
 * repetido, una línea opcional de palabras clave y secciones variables. Esta
 * función reparte cada línea en un único campo sin perder contenido; las
 * marcas de sección (`TEMARIOS:`, `DESTINATARIOS:`, `OBJETIVOS:`,
 * `Modalidades:`) se convierten en los campos y dejan de ser texto.
 */

export interface CourseSections {
  keywords: string;
  description: string;
  syllabus: string;
  audience: string;
  objectives: string;
  modality: string;
  modalities: string;
}

type Section = 'description' | 'syllabus' | 'audience' | 'objectives' | 'modalities';

const BULLET_RE = /^[–•-]/;
const TOPIC_RE = /^(tema|m[oó]dulo|unidad)\b/i;

export function isKeywordLine(line: string): boolean {
  const first = line.trim();
  if (!first) return false;
  const parts = first
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return (
    parts.length >= 2 &&
    !first.includes(':') &&
    !/[.]\s/.test(first) &&
    !first.endsWith('.') &&
    parts.every((part) => part.length <= 50)
  );
}

function trimBlock(lines: string[]): string {
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      if (out.length > 0 && out[out.length - 1] !== '') out.push('');
      continue;
    }
    out.push(line.trim());
  }
  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return out.join('\n');
}

export function splitCourseBody(body: string): CourseSections {
  const allLines = body.replace(/\r\n/g, '\n').split('\n');
  let index = 0;
  while (index < allLines.length && !allLines[index].trim()) index += 1;
  if (index < allLines.length && /^#\s+/.test(allLines[index].trim())) index += 1;

  const lines = allLines.slice(index);
  let keywordAt = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (!lines[i].trim()) continue;
    if (isKeywordLine(lines[i])) keywordAt = i;
    break;
  }
  const keywords = keywordAt >= 0 ? lines[keywordAt].trim() : '';
  const contentLines = keywordAt >= 0 ? lines.filter((_, i) => i !== keywordAt) : lines;

  const buffers: Record<Section, string[]> = {
    description: [],
    syllabus: [],
    audience: [],
    objectives: [],
    modalities: [],
  };
  let section: Section = 'description';
  let modality = '';
  let pendingModality = false;

  for (const rawLine of contentLines) {
    const line = rawLine.trim();
    if (!line) {
      buffers[section].push('');
      continue;
    }

    const modalidades = /^modalidades?\s*:\s*(.*)$/i.exec(line);
    if (modalidades) {
      section = 'modalities';
      const rest = modalidades[1].trim();
      if (rest) {
        if (!modality) modality = rest;
      } else if (!modality) {
        pendingModality = true;
      }
      continue;
    }
    // Algunos cuerpos traen la marca pegada al final de una viñeta
    // («...motores dieselModalidades: A distancia...»).
    const inlineModalidades = /(Modalidades|MODALIDADES)\s*:\s*(.*)$/.exec(line);
    if (inlineModalidades && inlineModalidades.index > 0) {
      const before = line.slice(0, inlineModalidades.index).trim();
      if (before) {
        if (section === 'description' && (BULLET_RE.test(before) || TOPIC_RE.test(before))) {
          section = 'syllabus';
        }
        buffers[section].push(before);
      }
      section = 'modalities';
      const rest = inlineModalidades[2].trim();
      if (rest) {
        if (!modality) modality = rest;
      } else if (!modality) {
        pendingModality = true;
      }
      continue;
    }
    if (/^modalidades?\s*$/i.test(line) || /^modalidades?\s*:?\s*$/i.test(line)) {
      section = 'modalities';
      if (!modality) pendingModality = true;
      continue;
    }
    if (pendingModality && section === 'modalities') {
      modality = line;
      pendingModality = false;
      continue;
    }

    const temario = /^temarios?(?:\s+del?\s+curso)?\s*:\s*(.*)$/i.exec(line);
    if (temario) {
      section = 'syllabus';
      if (temario[1].trim()) buffers.syllabus.push(temario[1].trim());
      continue;
    }
    if (/^temario completo(?: de este curso)?\s*:?\s*$/i.test(line)) {
      section = 'syllabus';
      continue;
    }

    const destinatarios = /^destinatarios?\s*:\s*(.*)$/i.exec(line);
    if (destinatarios) {
      section = 'audience';
      if (destinatarios[1].trim()) buffers.audience.push(destinatarios[1].trim());
      continue;
    }

    const objetivos = /^objetivos?(?:\s+del?\s+curso)?\s*:\s*(.*)$/i.exec(line);
    if (objetivos) {
      section = 'objectives';
      if (objetivos[1].trim()) buffers.objectives.push(objetivos[1].trim());
      continue;
    }
    if (/^objetivos?\s+del\s+curso\s*$/i.test(line) && section !== 'syllabus') {
      section = 'objectives';
      continue;
    }

    // Si todavía estamos en la presentación y empieza la estructura del
    // temario (viñeta o Tema/Módulo/Unidad), el resto pasa a Temarios.
    if (section === 'description' && (BULLET_RE.test(line) || TOPIC_RE.test(line))) {
      section = 'syllabus';
    }
    buffers[section].push(line);
  }

  return {
    keywords,
    description: trimBlock(buffers.description),
    syllabus: trimBlock(buffers.syllabus),
    audience: trimBlock(buffers.audience),
    objectives: trimBlock(buffers.objectives),
    modality,
    modalities: trimBlock(buffers.modalities),
  };
}
