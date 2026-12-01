from datetime import datetime, timezone
import json
from typing import List
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundError, ValidationError
from app.models.custom_field import CustomField, CustomFieldValue
from app.schemas.custom_field import CustomFieldCreate, CustomFieldValueCreate

VALID_FIELD_TYPES = {"TEXT", "NUMBER", "SELECT", "CHECKBOX", "BOOLEAN", "DATE"}


def validate_custom_field_value(field: CustomField, raw_value: str | None) -> str | None:
    text = raw_value.strip() if isinstance(raw_value, str) else None
    if field.is_required and not text:
        raise ValidationError(f"Custom field '{field.field_key}' is required")
    if not text:
        return text

    ftype = (field.field_type or "TEXT").upper()
    if ftype == "NUMBER":
        try:
            float(text)
        except ValueError as exc:
            raise ValidationError(f"Custom field '{field.field_key}' must be a valid number") from exc
    elif ftype in {"CHECKBOX", "BOOLEAN"}:
        if text.lower() not in {"true", "false", "1", "0"}:
            raise ValidationError(f"Custom field '{field.field_key}' must be a boolean")
    elif ftype == "DATE":
        try:
            datetime.fromisoformat(text.replace("Z", "+00:00"))
        except ValueError as exc:
            raise ValidationError(f"Custom field '{field.field_key}' must be an ISO date string") from exc
    elif ftype == "SELECT" and field.options_json:
        try:
            options = json.loads(field.options_json)
            if isinstance(options, list) and options and text not in [str(o) for o in options]:
                raise ValidationError(f"Custom field '{field.field_key}' value must be one of {options}")
        except (ValueError, TypeError):
            pass
    return text


class CustomFieldService:
    def __init__(self, db: Session):
        self.db = db

    def list_custom_fields(self, target_entity: str = "TICKET") -> List[CustomField]:
        return (
            self.db.query(CustomField)
            .filter(CustomField.target_entity == target_entity, CustomField.is_active.is_(True))
            .all()
        )

    def create_custom_field(self, cf_in: CustomFieldCreate) -> CustomField:
        normalized_type = cf_in.field_type.upper()
        if normalized_type not in VALID_FIELD_TYPES:
            raise ValidationError(f"Unsupported custom field type '{cf_in.field_type}'")
        existing = self.db.query(CustomField).filter(CustomField.field_key == cf_in.field_key).first()
        if existing:
            raise ValidationError(f"Custom field key '{cf_in.field_key}' already exists")

        data = cf_in.model_dump()
        data["field_type"] = normalized_type
        data["target_entity"] = cf_in.target_entity.upper()
        cf = CustomField(**data, created_at=datetime.now(timezone.utc))
        self.db.add(cf)
        self.db.commit()
        self.db.refresh(cf)
        return cf

    def set_field_value(self, val_in: CustomFieldValueCreate) -> CustomFieldValue:
        field = self.db.query(CustomField).filter(CustomField.id == val_in.custom_field_id).first()
        if not field:
            raise NotFoundError("CustomField", str(val_in.custom_field_id))
        validated_val = validate_custom_field_value(field, val_in.field_value)

        existing = (
            self.db.query(CustomFieldValue)
            .filter(
                CustomFieldValue.custom_field_id == val_in.custom_field_id,
                CustomFieldValue.entity_id == val_in.entity_id,
            )
            .first()
        )
        if existing:
            existing.field_value = validated_val
            self.db.commit()
            self.db.refresh(existing)
            return existing

        val = CustomFieldValue(
            custom_field_id=val_in.custom_field_id,
            entity_id=val_in.entity_id,
            field_value=validated_val,
            created_at=datetime.now(timezone.utc),
        )
        self.db.add(val)
        self.db.commit()
        self.db.refresh(val)
        return val

    def get_values_for_entity(self, entity_id: int) -> List[CustomFieldValue]:
        return (
            self.db.query(CustomFieldValue)
            .filter(CustomFieldValue.entity_id == entity_id)
            .all()
        )
