import json
import os
import re
import uuid

try:
    import boto3
except ImportError:  # Local editor/build environments may not include Lambda deps.
    boto3 = None


BUCKET_NAME = os.environ.get("MEDIA_BUCKET_NAME", "")
UPLOAD_EXPIRY_SECONDS = int(os.environ.get("UPLOAD_EXPIRY_SECONDS", "900"))


def handler(event, context):
    body = json.loads(event.get("body") or "{}")
    required = ["fileName", "contentType", "dayId", "counselorToken"]
    missing = [field for field in required if not body.get(field)]

    if missing:
        return response(400, {"message": f"Missing required fields: {', '.join(missing)}"})

    if boto3 is None or not BUCKET_NAME:
        return response(
            501,
            {
                "message": "S3 upload signing is not configured yet.",
                "objectKey": build_object_key(body),
            },
        )

    object_key = build_object_key(body)
    s3 = boto3.client("s3")
    upload = s3.generate_presigned_post(
        Bucket=BUCKET_NAME,
        Key=object_key,
        Fields={"Content-Type": body["contentType"]},
        Conditions=[{"Content-Type": body["contentType"]}],
        ExpiresIn=UPLOAD_EXPIRY_SECONDS,
    )

    return response(200, {"objectKey": object_key, "upload": upload})


def build_object_key(body):
    day_id = safe_segment(body["dayId"])
    counselor_token = safe_segment(body["counselorToken"])
    file_name = safe_segment(body["fileName"])
    unique_prefix = uuid.uuid4().hex[:12]

    return f"{day_id}/{counselor_token}/{unique_prefix}-{file_name}"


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
