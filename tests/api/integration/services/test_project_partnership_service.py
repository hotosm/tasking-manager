from datetime import datetime

import pytest

from backend.exceptions import NotFound
from backend.services.project_partnership_service import ProjectPartnershipService


@pytest.mark.anyio
class TestProjectPartnershipService:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture

    async def test_update_raises_not_found_if_partnership_does_not_exist(self):
        with pytest.raises(NotFound) as error:
            await ProjectPartnershipService.update_partnership_time_range(
                self.db, 999999, None, datetime(2024, 9, 30)
            )

        assert error.value.sub_code == "PARTNERSHIP_NOT_FOUND"

    async def test_delete_raises_not_found_if_partnership_does_not_exist(self):
        with pytest.raises(NotFound) as error:
            await ProjectPartnershipService.delete_partnership(999999, self.db)

        assert error.value.sub_code == "PARTNERSHIP_NOT_FOUND"
