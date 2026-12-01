from datetime import datetime, timezone
from typing import List
from sqlalchemy.orm import Session
from app.models.survey import SurveyResponse
from app.schemas.survey import SurveyCreate
from app.models.user import User
from app.core.exceptions import ValidationError
from app.services.ticket_service import TicketService


class SurveyService:
    def __init__(self, db: Session):
        self.db = db

    def submit_survey(self, survey_in: SurveyCreate, respondent: User) -> SurveyResponse:
        if not 1 <= survey_in.rating <= 5:
            raise ValidationError("Survey rating must be between 1 and 5")

        ticket = TicketService(self.db).get_ticket_by_id(survey_in.ticket_id, respondent)
        res = SurveyResponse(
            ticket_id=survey_in.ticket_id,
            respondent_id=respondent.id,
            rating=survey_in.rating,
            feedback_text=survey_in.feedback_text,
            agent_id=ticket.assigned_agent_id,
            created_at=datetime.now(timezone.utc)
        )
        self.db.add(res)
        self.db.commit()
        self.db.refresh(res)
        return res

    def list_surveys(self, current_user: User) -> List[SurveyResponse]:
        query = self.db.query(SurveyResponse)
        if current_user.role_name == "EMPLOYEE":
            query = query.filter(SurveyResponse.respondent_id == current_user.id)
        return query.order_by(SurveyResponse.created_at.desc()).all()
