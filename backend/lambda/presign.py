import json
import os
import re
import uuid
from datetime import datetime, timezone


DEFAULT_STATUS = "pending-upload"


def handler(event, context):
    body = json.loads(event.get("body") or "{}")
    required = ["originalFileName", "contentType", "sizeBytes", "counselorToken"]
    missing = [field for field in required if body.get(field) in [None, ""]]

    if missing:
        return response(400, {"message": f"Missing required fields: {', '.join(missing)}"})

    contract = build_upload_contract(body)
    return response(200, contract)


def build_upload_contract(body):
    upload_id = str(uuid.uuid4())
    uploaded_at = datetime.now(timezone.utc).isoformat()
    original_file_name = body["originalFileName"]
    content_type = body["contentType"]
    size_bytes = int(body["sizeBytes"])
    counselor = validate_counselor_token(body["counselorToken"])
    camp_day = detect_camp_day()
    object_key = build_object_key(
        camp_year=os.environ.get("CAMP_YEAR", "2026"),
        camp_day_id=camp_day["id"],
        upload_id=upload_id,
        original_file_name=original_file_name,
    )

    return {
        "uploadId": upload_id,
        "status": DEFAULT_STATUS,
        "uploadedAt": uploaded_at,
        "objectKey": object_key,
        "originalFileName": original_file_name,
        "contentType": content_type,
        "sizeBytes": size_bytes,
        "mediaKind": get_media_kind(content_type),
        "counselor": counselor,
        "campDay": camp_day,
        "metadata": {
            "uploadId": upload_id,
            "originalFileName": original_file_name,
            "contentType": content_type,
            "sizeBytes": str(size_bytes),
            "counselorToken": counselor["token"],
            "counselorSlug": counselor["slug"],
            "campDayId": camp_day["id"],
            "campDayLabel": camp_day["label"],
            "campYear": os.environ.get("CAMP_YEAR", "2026"),
            "status": DEFAULT_STATUS,
            "uploadedAt": uploaded_at,
        },
        "upload": {
            "method": "POST",
            "url": "mock://s3-presigned-post",
            "fields": {
                "key": object_key,
                "Content-Type": content_type,
                "x-amz-meta-upload-id": upload_id,
                "x-amz-meta-original-file-name": original_file_name,
                "x-amz-meta-counselor-token": counselor["token"],
                "x-amz-meta-camp-day-id": camp_day["id"],
                "x-amz-meta-status": DEFAULT_STATUS,
                "x-amz-meta-uploaded-at": uploaded_at,
            },
        },
    }


def validate_counselor_token(token):
    slug = safe_segment(token)
    return {
        "token": token,
        "name": os.environ.get("MOCK_COUNSELOR_NAME", "Validated Counselor"),
        "slug": slug,
    }


def detect_camp_day():
    return {
        "id": os.environ.get("MOCK_CAMP_DAY_ID", "day-1"),
        "label": os.environ.get("MOCK_CAMP_DAY_LABEL", "Day 1"),
        "date": os.environ.get("MOCK_CAMP_DAY_DATE", "2026-07-13"),
    }


def build_object_key(camp_year, camp_day_id, upload_id, original_file_name):
    return "/".join(
        [
            "uploads",
            safe_segment(camp_year),
            safe_segment(camp_day_id),
            upload_id,
            safe_segment(original_file_name),
        ]
    )


def get_media_kind(content_type):
    if content_type.startswith("image/"):
        return "photo"

    if content_type.startswith("video/"):
        return "video"

    return "file"


def safe_segment(value):
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "-", str(value)).strip("-")
    return cleaned.lower() or "unknown"


def response(status_code, payload):
    return {
        "statusCode": status_code,
        "headers": {
            "Access-Control-Allow-Origin": os.environ.get("ALLOWED_ORIGIN", "*"),
            "Access-Control-Allow-Headers": "content-type",
            "Access-Control-Allow-Methods": "OPTIONS,POST",
            "Content-Type": "application/json",
        },
        "body": json.dumps(payload),
    }
