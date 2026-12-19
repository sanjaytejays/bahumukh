from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app import store
from app.dependencies import AuthenticatedUser, get_current_user
from app.schemas import UploadResponse

router = APIRouter(prefix="/api/uploads", tags=["Uploads"])

ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB

ALLOWED_AUDIO_TYPES = {
    "audio/mpeg",
    "audio/mp3",
    "audio/mp4",
    "audio/x-m4a",
    "audio/m4a",
    "audio/wav",
    "audio/x-wav",
    "audio/ogg",
    "audio/webm",
    "video/webm",  # Some browsers report MediaRecorder audio-only webm as video/webm
}
MAX_AUDIO_BYTES = 8 * 1024 * 1024  # 8 MB (~2 min voice note)


@router.post("/image", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_image(
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(get_current_user),
):
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Upload JPEG, PNG, WebP, or GIF.",
        )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image must be 5 MB or smaller.",
        )

    result = store.upload_media(
        user=user,
        filename=file.filename or "image.png",
        content_type=content_type,
        data=data,
        kind="image",
    )
    return UploadResponse(**result)


@router.post("/audio", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_audio(
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(get_current_user),
):
    content_type = (file.content_type or "").lower().split(";")[0].strip()
    if content_type not in ALLOWED_AUDIO_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported audio format. Upload MP3, M4A, WAV, OGG, or WebM.",
        )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded audio is empty.")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Voice note must be 8 MB or smaller (~2 minutes).",
        )

    storage_mime = "audio/webm" if content_type == "video/webm" else content_type
    result = store.upload_media(
        user=user,
        filename=file.filename or "voice-note.webm",
        content_type=storage_mime,
        data=data,
        kind="audio",
    )
    return UploadResponse(**result)
