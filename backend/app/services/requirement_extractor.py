import re
from app.models import Requirement, SectionNode
from app.config import settings


REQUIREMENT_PATTERNS = [
    re.compile(r'\b(shall|must|required to|is required)\b', re.IGNORECASE),
    re.compile(r'\b(comply with|conform to|support)\b', re.IGNORECASE),
    re.compile(r'\b(minimum|maximum|at least|at most|no greater than|no less than)\b', re.IGNORECASE),
    re.compile(r'\b(frequency|clock|signal|voltage|current|impedance|bandwidth)\b', re.IGNORECASE),
    re.compile(r'\b(timing|latency|delay|period|cycle|edge|transition)\b', re.IGNORECASE),
    re.compile(r'\b(register|bit|byte|field|flag|data|packet|frame)\b', re.IGNORECASE),
    re.compile(r'\b(encode|decode|transmit|receive|assert|de-assert)\b', re.IGNORECASE),
    re.compile(r'\b(protocol|handshake|acknowledge|interrupt|reset)\b', re.IGNORECASE),
]

STRONG_REQUIREMENT_PATTERNS = [
    re.compile(r'\b(shall|must|required to|is required)\b', re.IGNORECASE),
]


def _should_skip_section(title: str) -> bool:
    title_lower = title.lower().strip()
    for keyword in settings.skip_section_keywords:
        if keyword in title_lower:
            return True
    return False


def _is_hardware_relevant(text: str) -> bool:
    strong_matches = sum(1 for p in STRONG_REQUIREMENT_PATTERNS if p.search(text))
    if strong_matches > 0:
        return True
    weak_matches = sum(1 for p in REQUIREMENT_PATTERNS if p.search(text))
    return weak_matches >= 2


def _extract_page_number(text_before: str) -> int:
    """Extract the most recent page number from <!-- PAGE N --> markers."""
    pages = re.findall(r'<!-- PAGE (\d+) -->', text_before)
    if pages:
        return int(pages[-1])
    return 1


def _clean_text(text: str) -> str:
    text = re.sub(r'<!-- PAGE \d+ -->', '', text)
    text = re.sub(r'\s+', ' ', text).strip()
    text = re.sub(r'\*\*|__|~~|`', '', text)
    return text


def _strip_bold(text: str) -> str:
    """Remove markdown bold markers from text."""
    return re.sub(r'\*\*', '', text).strip()


def _split_into_sentences(text: str) -> list[str]:
    sentences = re.split(r'(?<=[.!?])\s+(?=[A-Z])', text)
    return [s.strip() for s in sentences if len(s.strip()) > 20]


def _parse_sections(markdown: str) -> list[dict]:
    """Parse markdown into a flat list of sections with their content."""
    header_pattern = re.compile(r'^(#{1,6})\s+(.+)$', re.MULTILINE)

    sections = []
    matches = list(header_pattern.finditer(markdown))

    for i, match in enumerate(matches):
        level = len(match.group(1))
        raw_title = match.group(2).strip()
        title = _strip_bold(raw_title)

        section_num_match = re.match(r'^([\d]+(?:\.[\d]+)*)\s+(.+)', title)
        if not section_num_match:
            section_num_match = re.match(r'^(CEC\s+[\d]+(?:\.[\d]+)*)\s+(.+)', title)

        if section_num_match:
            section_number = section_num_match.group(1)
            section_title = section_num_match.group(2)
        else:
            section_number = ""
            section_title = title

        start = match.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(markdown)
        content = markdown[start:end].strip()

        text_before = markdown[:match.start()]
        page_number = _extract_page_number(text_before)

        sections.append({
            "level": level,
            "section_number": section_number,
            "title": section_title,
            "content": content,
            "page_number": page_number,
            "is_hardware": not _should_skip_section(section_title),
        })

    return sections


def _extract_requirements_from_content(
    content: str, section_number: str, section_title: str, base_page: int
) -> list[Requirement]:
    """Extract individual requirements from section content."""
    requirements = []
    paragraphs = re.split(r'\n\n+', content)

    req_counter = 0
    current_page = base_page

    for para in paragraphs:
        page_markers = re.findall(r'<!-- PAGE (\d+) -->', para)
        if page_markers:
            current_page = int(page_markers[-1])

        clean = _clean_text(para)
        if len(clean) < 30:
            continue

        if not _is_hardware_relevant(clean):
            continue

        sentences = _split_into_sentences(clean)
        if not sentences:
            sentences = [clean]

        for sentence in sentences:
            if len(sentence) < 25:
                continue

            has_strong = any(p.search(sentence) for p in STRONG_REQUIREMENT_PATTERNS)
            hw_keyword_count = sum(1 for p in REQUIREMENT_PATTERNS if p.search(sentence))

            if not has_strong and hw_keyword_count < 2:
                continue

            req_counter += 1
            req_id = f"REQ-{section_number or 'GEN'}-{req_counter:03d}"

            title_text = sentence[:80]
            if len(sentence) > 80:
                title_text = title_text.rsplit(' ', 1)[0] + "..."

            requirements.append(Requirement(
                req_id=req_id,
                title=title_text,
                description=sentence,
                section_number=section_number,
                section_title=section_title,
                page_number=current_page,
                source_text=sentence,
                is_hardware=True,
            ))

    return requirements


def _build_tree(flat_sections: list[dict]) -> list[SectionNode]:
    """Build hierarchical tree from flat section list."""
    root_nodes: list[SectionNode] = []
    stack: list[tuple[int, SectionNode]] = []

    for sec in flat_sections:
        node = SectionNode(
            id=f"sec-{sec['section_number']}" if sec['section_number'] else f"sec-{sec['title'][:30].replace(' ', '-')}",
            section_number=sec['section_number'],
            title=sec['title'],
            is_hardware=sec['is_hardware'],
            requirements=sec.get('requirements', []),
            children=[],
        )

        while stack and stack[-1][0] >= sec['level']:
            stack.pop()

        if stack:
            stack[-1][1].children.append(node)
        else:
            root_nodes.append(node)

        stack.append((sec['level'], node))

    return root_nodes


def _deduplicate_requirements(node: SectionNode) -> None:
    """Remove duplicate requirements within each section node (sub-block)."""
    seen_descriptions = set()
    unique_reqs = []
    for req in node.requirements:
        normalized = req.description.lower().strip()
        if normalized not in seen_descriptions:
            seen_descriptions.add(normalized)
            unique_reqs.append(req)
    node.requirements = unique_reqs

    for child in node.children:
        _deduplicate_requirements(child)


def _count_requirements(nodes: list[SectionNode]) -> int:
    count = 0
    for node in nodes:
        count += len(node.requirements)
        count += _count_requirements(node.children)
    return count


def extract_requirements(markdown: str) -> tuple[list[SectionNode], int]:
    """Main entry point: parse markdown and extract hierarchical requirements."""
    flat_sections = _parse_sections(markdown)

    for sec in flat_sections:
        if sec['is_hardware']:
            sec['requirements'] = _extract_requirements_from_content(
                sec['content'],
                sec['section_number'],
                sec['title'],
                sec['page_number'],
            )
        else:
            sec['requirements'] = []

    tree = _build_tree(flat_sections)

    for node in tree:
        _deduplicate_requirements(node)

    total = _count_requirements(tree)
    return tree, total
