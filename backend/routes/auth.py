import jwt
import hashlib
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from pydantic import BaseModel
import random
import time

from database import get_db
from models.user import User

router = APIRouter(prefix="/auth", tags=["auth"])

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

SECRET_KEY = "dummy-secret-key-for-local-dev-change-in-prod"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days



# =========================
# 📦 Schemas
# =========================
class SignupRequest(BaseModel):
    name: str
    email: str
    password: str
    phone_number: str


class LoginRequest(BaseModel):
    email: str
    password: str



class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    otp: str
    new_password: str


# =========================
# 🔐 Helpers
# =========================
def get_password_hash(password):
    # First hash with SHA256 (fixed length)
    sha256_hash = hashlib.sha256(password.encode()).hexdigest()
    return pwd_context.hash(sha256_hash)


def verify_password(plain_password, hashed_password):
    sha256_hash = hashlib.sha256(plain_password.encode()).hexdigest()
    return pwd_context.verify(sha256_hash, hashed_password)


def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)



# =========================
# 🧾 Signup
# =========================
@router.post("/signup")
def signup(request: SignupRequest, db: Session = Depends(get_db)):
    try:
        existing_user = db.query(User).filter(User.email == request.email).first()
        if existing_user:
            raise HTTPException(status_code=400, detail="Email already registered")

        hashed_password = get_password_hash(request.password)

        new_user = User(
            name=request.name,
            email=request.email,
            hashed_password=hashed_password,
            phone_number=request.phone_number
        )

        db.add(new_user)
        db.commit()
        db.refresh(new_user)

        return {
            "success": True,
            "message": "User registered successfully"
        }

    except HTTPException:
        raise
    except Exception as e:
        print("❌ SIGNUP ERROR:", str(e))
        raise HTTPException(status_code=500, detail=str(e))


# =========================
# 🔑 Login (Send OTP)
# =========================
@router.post("/login")
def login(request: LoginRequest, db: Session = Depends(get_db)):
    try:
        user = db.query(User).filter(User.email == request.email).first()

        if not user:
            raise HTTPException(status_code=401, detail="User not found")

        if not verify_password(request.password, user.hashed_password):
            raise HTTPException(status_code=401, detail="Invalid password")

        access_token = create_access_token({
            "sub": user.email,
            "name": user.name
        })

        return {
            "success": True,
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "name": user.name,
                "email": user.email
            }
        }

    except HTTPException:
        raise
    except Exception as e:
        print("❌ LOGIN ERROR:", str(e))
        raise HTTPException(status_code=500, detail="Login failed")



# =========================
# 🔁 Forgot Password (Send OTP)
# =========================
@router.post("/forgot-password")
def forgot_password(request: ForgotPasswordRequest, db: Session = Depends(get_db)):
    try:
        user = db.query(User).filter(User.email == request.email).first()

        if not user:
            raise HTTPException(status_code=404, detail="No account found with that email")

        otp = generate_otp()
        store_otp(f"reset_{user.email}", otp)

        print("\n" + "=" * 50)
        print(f"📠 RESET OTP for {user.email}: {otp}")
        print("=" * 50 + "\n")

        return {
            "success": True,
            "message": "Password reset OTP sent"
        }

    except HTTPException:
        raise
    except Exception as e:
        print("❌ FORGOT PASSWORD ERROR:", str(e))
        raise HTTPException(status_code=500, detail="Failed to send reset OTP")


# =========================
# 🔄 Reset Password
# =========================
@router.post("/reset-password")
def reset_password(request: ResetPasswordRequest, db: Session = Depends(get_db)):
    try:
        user = db.query(User).filter(User.email == request.email).first()

        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        is_valid, message = verify_stored_otp(f"reset_{request.email}", request.otp)

        if not is_valid:
            raise HTTPException(status_code=400, detail=message)

        user.hashed_password = get_password_hash(request.new_password)
        db.commit()

        return {
            "success": True,
            "message": "Password reset successful"
        }

    except HTTPException:
        raise
    except Exception as e:
        print("❌ RESET PASSWORD ERROR:", str(e))
        raise HTTPException(status_code=500, detail="Password reset failed")