"""Uygulamaya özel hata türleri."""


class NotFoundError(Exception):
    """İstenen kayıt bulunamadığında servis katmanı bu hatayı fırlatır."""

    def __init__(self, resource: str, resource_id: int):
        self.resource = resource
        self.resource_id = resource_id
        super().__init__(f"{resource} bulunamadı: id={resource_id}")
