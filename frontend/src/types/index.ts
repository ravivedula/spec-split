export interface Requirement {
  req_id: string;
  title: string;
  description: string;
  section_number: string;
  section_title: string;
  page_number: number;
  source_text: string;
  is_hardware: boolean;
}

export interface SectionNode {
  id: string;
  section_number: string;
  title: string;
  is_hardware: boolean;
  requirements: Requirement[];
  children: SectionNode[];
}

export interface Specification {
  id: string;
  name: string;
  filename: string;
  upload_date: string;
  status: string;
  error_message?: string;
  requirement_count: number;
}

export interface SpecificationDetail extends Specification {
  requirement_tree: SectionNode[];
}

export interface SearchResult {
  page: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  width: number;
  height: number;
}
