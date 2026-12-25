from unittest.mock import AsyncMock, patch

import pytest
from fastapi.encoders import jsonable_encoder

from backend.services.mapswipe_service import MapswipeService

FILTERED_STATS_RESPONSE = {
    "data": {
        "communityUserGroupStats": {
            "id": "1",
            "filteredStats": {
                "areaSwipedByProjectType": [],
                "swipeByDate": [
                    {"taskDate": "2026-01-01", "totalSwipes": 120},
                    {"taskDate": "2026-01-02", "totalSwipes": 45},
                ],
                "contributorsByDate": [
                    {"taskDate": "2026-01-01", "totalContributors": 3},
                    {"taskDate": "2026-01-02", "totalContributors": 1},
                ],
                "swipeByOrganizationName": [],
                "swipeByProjectGeo": [],
                "swipeByProjectType": [],
                "swipeTimeByDate": [],
            },
        }
    }
}


@pytest.mark.anyio
async def test_fetch_filtered_partner_stats_returns_contributors_by_date():
    with patch.object(
        MapswipeService, "_post_graphql", new_callable=AsyncMock
    ) as mock_post:
        mock_post.return_value = FILTERED_STATS_RESPONSE
        dto = await MapswipeService().fetch_filtered_partner_stats(
            1, "group-id", "2026-01-01", "2026-01-31"
        )

    query = mock_post.call_args.args[0]["query"]
    assert "contributorsByDate" in query
    assert "totalContributors" in query

    body = jsonable_encoder(dto)
    assert body["contributorsByDate"] == [
        {"taskDate": "2026-01-01", "totalContributors": 3},
        {"taskDate": "2026-01-02", "totalContributors": 1},
    ]
    assert body["contributionsByDate"] == [
        {"taskDate": "2026-01-01", "totalcontributions": 120},
        {"taskDate": "2026-01-02", "totalcontributions": 45},
    ]
