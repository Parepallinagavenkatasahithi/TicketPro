import html
import re
from typing import Dict, List
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundError
from app.models.email_template import EmailTemplate
from app.schemas.email_template import EmailTemplateCreate

_PLACEHOLDER_RE = re.compile(r"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}")


def render_template_text(template_str: str, variables: Dict[str, object], escape_html: bool = True) -> str:
    """Substitute {{ key }} placeholders with optional HTML escaping for XSS safety."""

    def _replace(match: re.Match) -> str:
        key = match.group(1)
        if key not in variables or variables[key] is None:
            return ""
        raw = str(variables[key])
        return html.escape(raw, quote=True) if escape_html else raw

    return _PLACEHOLDER_RE.sub(_replace, template_str)


class EmailTemplateService:
    def __init__(self, db: Session):
        self.db = db

    def list_templates(self) -> List[EmailTemplate]:
        return self.db.query(EmailTemplate).filter(EmailTemplate.is_active.is_(True)).all()

    def get_template(self, template_id: int) -> EmailTemplate:
        tmpl = self.db.query(EmailTemplate).filter(EmailTemplate.id == template_id).first()
        if not tmpl:
            raise NotFoundError("EmailTemplate", str(template_id))
        return tmpl

    def create_template(self, tmpl_in: EmailTemplateCreate) -> EmailTemplate:
        tmpl = EmailTemplate(**tmpl_in.model_dump())
        self.db.add(tmpl)
        self.db.commit()
        self.db.refresh(tmpl)
        return tmpl

    def preview_template(self, template_id: int, variables: Dict[str, object]) -> Dict[str, str]:
        tmpl = self.get_template(template_id)
        return {
            "subject": render_template_text(tmpl.subject_template, variables, escape_html=False),
            "body": render_template_text(tmpl.body_template, variables, escape_html=True),
        }
