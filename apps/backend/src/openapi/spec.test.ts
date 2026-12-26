import { openApiSpec } from './spec';

describe('admin board and subcategory API documentation', () => {
    it('documents the renamed routes, filter and product field', () => {
        expect(openApiSpec.paths['/api/admin/board/products'].get.security).toEqual([{ cookieAuth: [] }, { bearerAuth: [] }]);
        expect(openApiSpec.paths['/api/admin/board/sub-categories'].get.security).toEqual([{ cookieAuth: [] }, { bearerAuth: [] }]);
        expect(openApiSpec.paths['/api/flashes'].get.parameters[0].name).toBe('subCategory');
        expect(openApiSpec.paths['/api/flashes/sub-categories'].get.responses['200'].content['application/json'].schema.$ref)
            .toBe('#/components/schemas/FlashSubCategoryListResponse');
        expect(openApiSpec.components.schemas.FlashSubCategoryListResponse.properties.data.items.type).toBe('string');
        expect(openApiSpec.components.schemas.UpsertAdminProductRequest.properties.subCategoryNames.type).toBe('array');
        expect(openApiSpec.components.schemas.I18nAutomationTriggerRequest.properties.entityType.enum)
            .toContain('sub-category');
    });
});
