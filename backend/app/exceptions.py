"""Uygulamaya özel hata türleri."""


class NotFoundError(Exception):
    """İstenen kayıt bulunamadığında servis katmanı bu hatayı fırlatır (-> 404)."""

    def __init__(self, resource: str, resource_id: int):
        self.resource = resource
        self.resource_id = resource_id
        super().__init__(f"{resource} bulunamadı: id={resource_id}")


class BusinessRuleError(Exception):
    """Veri biçim olarak doğru ama bir iş kuralını ihlal ediyorsa fırlatılır (-> 422)."""

    def __init__(self, field: str, message: str, error_type: str = "business_rule"):
        self.field = field
        self.message = message
        self.error_type = error_type
        super().__init__(message)
