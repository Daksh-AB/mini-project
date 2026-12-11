"""Typed API request and response schemas."""

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator


def _validate_strong_password(value: str) -> str:
    if len(value) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if not re.search(r"[A-Z]", value):
        raise ValueError("Password must include at least one uppercase letter.")
    if not re.search(r"[a-z]", value):
        raise ValueError("Password must include at least one lowercase letter.")
    if not re.search(r"\d", value):
        raise ValueError("Password must include at least one number.")
    if not re.search(r"[^A-Za-z0-9]", value):
        raise ValueError("Password must include at least one special character.")
    return value


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=256)


class SignupRequest(BaseModel):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=8, max_length=256)

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, v: str) -> str:
        return _validate_strong_password(v)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    role: str
    must_change: bool


class EmployeeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    skills: str = Field(min_length=1, max_length=1000)
    availability: str = Field(default="Available", max_length=40)
    max_capacity: float = Field(default=40, ge=0)
    current_workload: float = Field(default=0, ge=0)
    experience_years: float = Field(default=0, ge=0)
    historical_performance: float = Field(default=1, ge=0)
    email: str = Field(default="", max_length=200)
    registration_number: str = Field(default="", max_length=80)
    team_id: int | None = Field(default=None, gt=0)


class TeamCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=500)
    skills: str = Field(default="", max_length=1000)
    image_url: str = Field(default="", max_length=2000)


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=2000)
    status: Literal["Planning", "Active", "On Hold", "Completed"] = "Planning"
    team_id: int | None = Field(default=None, gt=0)


class ImageUpdate(BaseModel):
    image_url: str = Field(default="", max_length=2_000_000)


class TeamMemberUpdate(BaseModel):
    employee_id: int = Field(gt=0)


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5000)
    required_skills: str = Field(min_length=1, max_length=1000)
    priority: str = Field(default="Medium")
    estimated_hours: float = Field(gt=0)
    task_complexity: float = Field(default=3, ge=1, le=10)
    project_id: int | None = Field(default=None, gt=0)


class TaskStatusUpdate(BaseModel):
    status: Literal["Pending", "In Progress", "Completed", "Delayed"]


class AssignmentCreate(BaseModel):
    task_id: int = Field(gt=0)
    employee_id: int = Field(gt=0)


class ReallocationApproval(BaseModel):
    task_id: int = Field(gt=0)
    old_employee_id: int = Field(gt=0)
    new_employee_id: int = Field(gt=0)
    reason: str = Field(default="Manager-approved reallocation", max_length=1000)


class DisturbanceCreate(BaseModel):
    disturbance_type: Literal["unavailability", "workload_overload", "task_delay"]
    employee_id: int | None = Field(default=None, gt=0)
    task_id: int | None = Field(default=None, gt=0)
    new_workload: float | None = Field(default=None, ge=0)
    description: str = Field(min_length=1, max_length=1000)


class DisturbanceUpdate(BaseModel):
    status: Literal["Active", "Resolved"] | None = None
    description: str | None = Field(default=None, min_length=1, max_length=1000)


class PredictionCreate(BaseModel):
    task_id: int = Field(gt=0)
    employee_id: int = Field(gt=0)
    save: bool = True


class ProjectRiskPrediction(BaseModel):
    Team_Size: float = Field(default=10, ge=0)
    Estimated_Timeline_Months: float = Field(default=12, ge=0)
    Complexity_Score: float = Field(default=5, ge=0)
    External_Dependencies_Count: float = Field(default=2, ge=0)
    Change_Request_Frequency: float = Field(default=1, ge=0)
    Team_Turnover_Rate: float = Field(default=0.2, ge=0)
    Previous_Delivery_Success_Rate: float = Field(default=0.8, ge=0, le=1)
    Current_Phase_Duration_Months: float = Field(default=3, ge=0)
    Resource_Contention_Level: str = Field(default="Medium", max_length=40)
    Project_Type: str = Field(default="IT", max_length=80)
    Methodology_Used: str = Field(default="Agile", max_length=80)
    Priority_Level: str = Field(default="Medium", max_length=40)
    Team_Experience_Level: str = Field(default="Mixed", max_length=40)


class UserCreate(BaseModel):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=8, max_length=256)
    role: Literal["manager", "viewer"] = "viewer"

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, v: str) -> str:
        return _validate_strong_password(v)


class OperationalDataReset(BaseModel):
    confirmation: str = Field(min_length=1, max_length=64)
