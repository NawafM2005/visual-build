from pathlib import Path
from zoneinfo import ZoneInfo

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    google_places_api_key: str = Field(default="", alias="GOOGLE_PLACES_API_KEY")
    google_sheet_id: str = Field(default="", alias="GOOGLE_SHEET_ID")
    google_service_account_json: str = Field(
        default="./service-account.json", alias="GOOGLE_SERVICE_ACCOUNT_JSON"
    )

    twilio_account_sid: str = Field(default="", alias="TWILIO_ACCOUNT_SID")
    twilio_auth_token: str = Field(default="", alias="TWILIO_AUTH_TOKEN")
    twilio_from_number: str = Field(default="", alias="TWILIO_FROM_NUMBER")

    sender_name: str = Field(default="VisualBuild", alias="SENDER_NAME")
    daily_send_cap: int = Field(default=100, alias="DAILY_SEND_CAP")
    per_second_cap: float = Field(default=1.0, alias="PER_SECOND_CAP")
    quiet_hours_start: int = Field(default=9, alias="QUIET_HOURS_START")
    quiet_hours_end: int = Field(default=18, alias="QUIET_HOURS_END")
    default_timezone: str = Field(default="America/Toronto", alias="DEFAULT_TIMEZONE")
    template_version: str = Field(default="v1", alias="TEMPLATE_VERSION")

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.default_timezone)

    @property
    def service_account_path(self) -> Path:
        p = Path(self.google_service_account_json)
        return p if p.is_absolute() else ROOT / p

    @property
    def data_dir(self) -> Path:
        d = ROOT / "data"
        d.mkdir(parents=True, exist_ok=True)
        return d


settings = Settings()
