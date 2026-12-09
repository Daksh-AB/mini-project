"""Typed API request and response schemas."""

from typing import Literal

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=256)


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


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5000)
    required_skills: str = Field(min_length=1, max_length=1000)
    priority: str = Field(default="Medium")
    estimated_hours: float = Field(gt=0)
    task_complexity: float = Field(default=3, ge=1, le=10)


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
