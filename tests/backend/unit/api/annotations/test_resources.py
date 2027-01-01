import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from backend.api.annotations import resources


class TestPostAnnotations(unittest.IsolatedAsyncioTestCase):
    def request(self, body):
        request = AsyncMock()
        request.json = AsyncMock(return_value=body)
        return request

    async def post(self, permitted, body=None):
        user = SimpleNamespace(id=7)
        with (
            patch.object(
                resources.ProjectAdminService,
                "is_user_action_permitted_on_project",
                new=AsyncMock(return_value=permitted),
            ) as permitted_mock,
            patch.object(
                resources.Task, "get_tasks", new=AsyncMock(return_value=[])
            ) as get_tasks,
            patch.object(
                resources.TaskAnnotationsService,
                "add_or_update_annotation",
                new=AsyncMock(),
            ) as add_annotation,
        ):
            result = await resources.post_annotations(
                self.request({"tasks": []} if body is None else body),
                project_id=3,
                annotation_type="ml",
                user=user,
                db=object(),
            )
        return result, permitted_mock, get_tasks, add_annotation

    async def test_signed_in_non_manager_cannot_post_annotations(self):
        result, permitted_mock, get_tasks, add_annotation = await self.post(False)

        self.assertEqual(result.status_code, 403)
        permitted_mock.assert_awaited_once()
        self.assertEqual(permitted_mock.await_args.args[:2], (7, 3))
        get_tasks.assert_not_awaited()
        add_annotation.assert_not_awaited()

    async def test_manager_can_post_annotations(self):
        result, _, get_tasks, add_annotation = await self.post(True)

        self.assertEqual(result, 3)
        get_tasks.assert_awaited_once()
        add_annotation.assert_not_awaited()

    async def test_manager_with_invalid_body_gets_400(self):
        result, _, get_tasks, _ = await self.post(True, body={})

        self.assertEqual(result.status_code, 400)
        get_tasks.assert_not_awaited()


if __name__ == "__main__":
    unittest.main()
