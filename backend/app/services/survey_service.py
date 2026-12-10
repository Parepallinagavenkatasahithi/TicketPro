from datetime import datetime, timezone
from typing import List
from sqlalchemy import case, func
from sqlalchemy.orm import Session
from app.models.survey import SurveyResponse
from app.schemas.survey import SurveyCreate, SurveySummary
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
        existing = (
            self.db.query(SurveyResponse.id)
            .filter(
                SurveyResponse.ticket_id == survey_in.ticket_id,
                SurveyResponse.respondent_id == respondent.id,
            )
            .first()
        )
        if existing:
            raise ValidationError("A survey has already been submitted for this ticket")

        res = SurveyResponse(
            ticket_id=survey_in.ticket_id,
            respondent_id=respondent.id,
            rating=survey_in.rating,
            feedback_text=survey_in.feedback_text,
            agent_id=ticket.assigned_agent_id,
            created_at=datetime.now(timezone.utc),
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

    def get_summary(self) -> SurveySummary:
        total, avg_rating, positive_count = (
            self.db.query(
                func.count(SurveyResponse.id),
                func.avg(SurveyResponse.rating),
                func.sum(case((SurveyResponse.rating >= 4, 1), else_=0)),
            )
            .one()
        )
        total_int = int(total or 0)
        if total_int == 0:
            return SurveySummary(
                total_responses=0,
                average_rating=0.0,
                satisfaction_percent=0.0,
            )
        pos_int = int(positive_count or 0)
        return SurveySummary(
            total_responses=total_int,
            average_rating=round(float(avg_rating or 0.0), 2),
            satisfaction_percent=round((pos_int / total_int) * 100.0, 2),
        )
