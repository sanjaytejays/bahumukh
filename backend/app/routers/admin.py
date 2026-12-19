from fastapi import APIRouter, Depends, Response, status

from app import store
from app.dependencies import AuthenticatedUser, require_admin
from app.schemas import (
    AdminModerationUpdate,
    AdminOverviewResponse,
    PostSummary,
    ReportResponse,
    ReportUpdate,
)

router = APIRouter(prefix="/api/admin", tags=["Admin Moderation"])


@router.get("/overview", response_model=AdminOverviewResponse)
def get_overview(_admin: AuthenticatedUser = Depends(require_admin)):
    return store.get_admin_overview()


@router.get("/posts", response_model=list[PostSummary])
def list_admin_posts(_admin: AuthenticatedUser = Depends(require_admin)):
    return store.list_admin_posts()


@router.patch("/posts/{post_id}/moderation", response_model=PostSummary)
def moderate_post(
    post_id: str,
    payload: AdminModerationUpdate,
    _admin: AuthenticatedUser = Depends(require_admin),
):
    return store.moderate_post(post_id, payload)


@router.delete("/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_post(
    post_id: str,
    _admin: AuthenticatedUser = Depends(require_admin),
):
    store.admin_delete_post(post_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/reports", response_model=list[ReportResponse])
def list_reports(_admin: AuthenticatedUser = Depends(require_admin)):
    return store.list_admin_reports()


@router.patch("/reports/{report_id}", response_model=ReportResponse)
def update_report(
    report_id: str,
    payload: ReportUpdate,
    _admin: AuthenticatedUser = Depends(require_admin),
):
    return store.update_report_status(report_id, payload)
