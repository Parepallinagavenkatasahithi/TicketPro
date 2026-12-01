from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.knowledge_base import ArticleOut, ArticleCreate, ArticleUpdate, ArticleFeedback
from app.services.kb_service import KBService
from app.security.rbac import get_current_user, require_permission
from app.models.knowledge_base import KnowledgeBaseArticle
from app.models.user import User

router = APIRouter()


def _serialize_article(a: KnowledgeBaseArticle) -> ArticleOut:
    return ArticleOut(
        id=a.id,
        title=a.title,
        slug=a.slug,
        category_id=a.category_id,
        category_name=a.category.name if a.category else None,
        content=a.content,
        author_id=a.author_id,
        author_name=a.author.full_name if a.author else "Support Team",
        status=a.status,
        view_count=a.view_count,
        helpful_count=a.helpful_count,
        unhelpful_count=a.unhelpful_count,
        tags=a.tags,
        created_at=a.created_at,
        updated_at=a.updated_at,
    )


@router.get("", response_model=List[ArticleOut])
def list_articles(
    response: Response,
    category_id: Optional[int] = None,
    search: Optional[str] = None,
    status: str = "PUBLISHED",
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = KBService(db)
    articles, total = service.list_articles(category_id=category_id, search=search, status=status, skip=skip, limit=limit)
    response.headers["X-Total-Count"] = str(total)
    return [_serialize_article(a) for a in articles]


@router.post("", response_model=ArticleOut, status_code=status.HTTP_201_CREATED)
def create_article(
    article_in: ArticleCreate,
    current_user: User = Depends(require_permission("kb.manage")),
    db: Session = Depends(get_db),
):
    service = KBService(db)
    return _serialize_article(service.create_article(article_in, current_user))


@router.get("/{identifier}", response_model=ArticleOut)
def get_article(
    identifier: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = KBService(db)
    return _serialize_article(service.get_article_by_id_or_slug(identifier))


@router.put("/{article_id}", response_model=ArticleOut)
def update_article(
    article_id: int,
    article_in: ArticleUpdate,
    current_user: User = Depends(require_permission("kb.manage")),
    db: Session = Depends(get_db),
):
    service = KBService(db)
    return _serialize_article(service.update_article(article_id, article_in))


@router.delete("/{article_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_article(
    article_id: int,
    current_user: User = Depends(require_permission("kb.manage")),
    db: Session = Depends(get_db),
):
    service = KBService(db)
    service.delete_article(article_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{article_id}/feedback", response_model=ArticleOut)
def rate_article(
    article_id: int,
    feedback: ArticleFeedback,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = KBService(db)
    return _serialize_article(service.rate_helpfulness(article_id, feedback.is_helpful))
