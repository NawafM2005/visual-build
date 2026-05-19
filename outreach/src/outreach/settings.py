from pathlib import Path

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

    sender_name: str = Field(default="VisualBuild", alias="SENDER_NAME")
    template_version: str = Field(default="v1", alias="TEMPLATE_VERSION")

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
