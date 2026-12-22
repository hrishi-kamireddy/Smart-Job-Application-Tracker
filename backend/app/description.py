"""Convert third-party HTML job descriptions to safe, readable plain text."""

from html.parser import HTMLParser
import re


class _DescriptionParser(HTMLParser):
    _BLOCK_TAGS = {"address", "article", "br", "div", "h1", "h2", "h3", "h4", "li", "ol", "p", "section", "ul"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self._ignored_depth = 0

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style"}:
            self._ignored_depth += 1
        elif not self._ignored_depth and tag in self._BLOCK_TAGS:
            self.parts.append("\n• " if tag == "li" else "\n")

    def handle_endtag(self, tag):
        if tag in {"script", "style"} and self._ignored_depth:
            self._ignored_depth -= 1
        elif not self._ignored_depth and tag in self._BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self._ignored_depth:
            self.parts.append(data)


def clean_job_description(value):
    """Strip markup and normalize whitespace without rendering untrusted HTML."""
    if not value:
        return ""
    parser = _DescriptionParser()
    try:
        parser.feed(value)
        parser.close()
        text = "".join(parser.parts)
    except Exception:
        # Malformed markup should still become inert, readable text.
        text = re.sub(r"<[^>]*>", " ", value)
    # Feeds can truncate a long description in the middle of an HTML tag.
    text = re.sub(r"<\s*/?\s*[a-z][^>]*$", "", text, flags=re.IGNORECASE)
    lines = [re.sub(r"[\t \f\v]+", " ", line).strip() for line in text.splitlines()]
    return "\n".join(line for line in lines if line)
