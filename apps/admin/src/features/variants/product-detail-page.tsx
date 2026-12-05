import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Pencil, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useParams } from "react-router-dom";

import { Button, Surface } from "@farta/ui";

import { MediaPicker } from "../../components/media-picker";
import { PageHeader, QueryState } from "../../components/page";
import { InventoryAdjustment } from "../inventory/inventory-adjustment";
import { adminApi, type Product, type Variant } from "../../lib/api";
import { errorMessage } from "../../lib/errors";
import {
  productSchema,
  type ProductFormInput,
  type ProductInput,
} from "../products/product-schema";
import {
  CATALOG_NORMALIZED_COLORS,
  variantSchema,
  type VariantFormInput,
  type VariantInput,
} from "./variant-schema";

export function toProductFormValues(product: Product): ProductFormInput | null {
  const parsed = productSchema.safeParse({
    name: product.name,
    categoryIds: product.categoryIds,
    coverMediaId: product.coverMediaId ?? "",
    shortDescription: product.shortDescription ?? "",
    description: product.description ?? "",
    occasion: product.occasion ?? "",
    material: product.material ?? "",
    cutStyle: product.cutStyle ?? "",
    tags: product.tags.join(", "),
    seoTitle: product.seo.title ?? "",
    seoDescription: product.seo.description ?? "",
    status: product.status,
  });
  return parsed.success ? parsed.data : null;
}

/** Why the editor cannot be filled or saved, so a blank form is never silent. */
export function productFormNotice(product: Product): string | null {
  if (product.status === "ARCHIVED")
    return "Sản phẩm đã lưu trữ nên không thể chỉnh sửa.";
  return toProductFormValues(product)
    ? null
    : "Dữ liệu sản phẩm này không đúng định dạng hiện tại nên chưa thể chỉnh sửa tại đây.";
}

export function ProductDetailPage() {
  const { productId = "" } = useParams();
  const queryClient = useQueryClient();
  const variants = useQuery({
    queryKey: ["variants", productId],
    queryFn: () => adminApi.variants(productId),
    enabled: Boolean(productId),
  });
  const product = useQuery({
    queryKey: ["product", productId],
    queryFn: () => adminApi.product(productId),
    enabled: Boolean(productId),
  });
  const categories = useQuery({
    queryKey: ["categories", "product-editor"],
    queryFn: () => adminApi.categories({ limit: 100 }),
  });
  const productForm = useForm<ProductFormInput, unknown, ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "",
      categoryIds: [],
      coverMediaId: "",
      shortDescription: "",
      description: "",
      occasion: undefined,
      material: undefined,
      cutStyle: undefined,
      tags: "",
      seoTitle: "",
      seoDescription: "",
      status: "DRAFT",
    },
  });
  useEffect(() => {
    if (!product.data) return;
    const values = toProductFormValues(product.data);
    if (values) productForm.reset(values);
  }, [product.data, productForm]);
  const notice = product.data ? productFormNotice(product.data) : null;
  const saveProduct = useMutation({
    mutationFn: (value: ProductInput) =>
      adminApi.updateProduct(productId, {
        name: value.name,
        categoryIds: value.categoryIds,
        coverMediaId: value.coverMediaId || null,
        shortDescription: value.shortDescription || null,
        description: value.description || null,
        occasion: value.occasion || null,
        material: value.material || null,
        cutStyle: value.cutStyle || null,
        tags: (value.tags ?? "")
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        seo: {
          title: value.seoTitle || null,
          description: value.seoDescription || null,
        },
        status: value.status,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["product", productId] });
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
  const form = useForm<VariantFormInput, unknown, VariantInput>({
    resolver: zodResolver(variantSchema),
    defaultValues: {
      sku: "",
      color: "",
      normalizedColor: "black",
      colorCode: "",
      size: "",
      price: 0,
      mediaId: "",
      lowStockThreshold: 5,
    },
  });
  const create = useMutation({
    mutationFn: (value: VariantInput) =>
      adminApi.createVariant(productId, {
        sku: value.sku,
        color: value.color,
        normalizedColor: value.normalizedColor,
        colorCode: value.colorCode || null,
        size: value.size,
        price: value.price,
        compareAtPrice: value.compareAtPrice ?? null,
        mediaIds: value.mediaId ? [value.mediaId] : [],
        lowStockThreshold: value.lowStockThreshold,
      }),
    onSuccess: async () => {
      form.reset();
      await queryClient.invalidateQueries({
        queryKey: ["variants", productId],
      });
    },
  });
  return (
    <>
      <PageHeader
        eyebrow="Variant editor"
        title="Biến thể & tồn kho"
        description="Giá dùng integer VND; SKU được normalize và bảo vệ bằng unique index."
      />
      <Surface className="panel">
        <div className="panel-heading">
          <h2>Thông tin sản phẩm</h2>
          {product.data?.status === "ACTIVE" && (
            <a
              className="text-link"
              href={`${import.meta.env.VITE_STOREFRONT_URL ?? "http://localhost:3000"}/product/${product.data.slug}`}
              rel="noreferrer"
              target="_blank"
            >
              Xem storefront
            </a>
          )}
        </div>
        <QueryState pending={product.isPending} error={product.error} />
        {product.data && (
          <form
            className="product-editor"
            onSubmit={productForm.handleSubmit((value) =>
              saveProduct.mutate(value),
            )}
          >
            <label>
              Tên sản phẩm
              <input {...productForm.register("name")} />
            </label>
            <fieldset className="category-checklist">
              <legend>Danh mục</legend>
              {categories.data?.items.map((item) => (
                <label key={item.id}>
                  <input
                    type="checkbox"
                    value={item.id}
                    {...productForm.register("categoryIds")}
                  />
                  {item.name}
                </label>
              ))}
            </fieldset>
            <label>
              Dịp mặc
              <select {...productForm.register("occasion")}>
                <option value="">Chưa xác định</option>
                <option value="casual">Hằng ngày</option>
                <option value="work">Công sở</option>
                <option value="formal">Trang trọng</option>
                <option value="party">Tiệc</option>
                <option value="travel">Du lịch</option>
                <option value="active">Vận động</option>
              </select>
            </label>
            <label>
              Chất liệu
              <select {...productForm.register("material")}>
                <option value="">Chưa xác định</option>
                <option value="cotton">Cotton</option>
                <option value="linen">Linen</option>
                <option value="silk">Silk</option>
                <option value="wool">Wool</option>
                <option value="polyester">Polyester</option>
                <option value="denim">Denim</option>
                <option value="leather">Leather</option>
                <option value="viscose">Viscose</option>
                <option value="modal">Modal</option>
              </select>
            </label>
            <label>
              Dáng
              <select {...productForm.register("cutStyle")}>
                <option value="">Chưa xác định</option>
                <option value="regular">Regular</option>
                <option value="relaxed">Relaxed</option>
                <option value="slim">Slim</option>
                <option value="oversized">Oversized</option>
                <option value="straight">Straight</option>
                <option value="a-line">A-line</option>
                <option value="bodycon">Bodycon</option>
              </select>
            </label>
            <label>
              Trạng thái
              <select {...productForm.register("status")}>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </label>
            <MediaPicker
              emptyLabel="Chọn sau"
              id="product-editor-cover"
              label="Ảnh bìa"
              onChange={(value) =>
                productForm.setValue("coverMediaId", value, {
                  shouldDirty: true,
                })
              }
              resourceType="image"
              value={productForm.watch("coverMediaId") ?? ""}
            />
            <label>
              Mô tả ngắn
              <textarea
                rows={3}
                {...productForm.register("shortDescription")}
              />
            </label>
            <label>
              Mô tả sản phẩm
              <textarea rows={7} {...productForm.register("description")} />
            </label>
            <label>
              Tags, phân cách bằng dấu phẩy
              <input {...productForm.register("tags")} />
            </label>
            <label>
              SEO title
              <input {...productForm.register("seoTitle")} />
            </label>
            <label>
              SEO description
              <textarea rows={3} {...productForm.register("seoDescription")} />
            </label>
            {Object.keys(productForm.formState.errors).length > 0 && (
              <p className="form-error" role="alert">
                Vui lòng kiểm tra thông tin sản phẩm.
              </p>
            )}
            {saveProduct.error && (
              <p className="form-error" role="alert">
                {errorMessage(saveProduct.error)}
              </p>
            )}
            {notice && (
              <p className="form-error" role="alert">
                {notice}
              </p>
            )}
            <Button
              disabled={saveProduct.isPending || notice !== null}
              type="submit"
            >
              Lưu sản phẩm
            </Button>
          </form>
        )}
      </Surface>
      <Surface className="panel">
        <form
          className="inline-form variant-form"
          onSubmit={form.handleSubmit((value) => create.mutate(value))}
        >
          <label>
            SKU
            <input {...form.register("sku")} />
          </label>
          <label>
            Màu
            <input {...form.register("color")} />
          </label>
          <label>
            Màu chuẩn
            <select {...form.register("normalizedColor")}>
              {CATALOG_NORMALIZED_COLORS.map((color) => (
                <option key={color} value={color}>
                  {color}
                </option>
              ))}
            </select>
          </label>
          <label>
            Mã màu
            <input placeholder="#171717" {...form.register("colorCode")} />
          </label>
          <label>
            Size
            <input {...form.register("size")} />
          </label>
          <label>
            Giá VND
            <input
              inputMode="numeric"
              {...form.register("price", { valueAsNumber: true })}
            />
          </label>
          <label>
            Giá so sánh
            <input
              inputMode="numeric"
              {...form.register("compareAtPrice", {
                setValueAs: (value) =>
                  value === "" ? undefined : Number(value),
              })}
            />
          </label>
          <label>
            Ngưỡng sắp hết
            <input
              inputMode="numeric"
              {...form.register("lowStockThreshold", { valueAsNumber: true })}
            />
          </label>
          <MediaPicker
            emptyLabel="Dùng ảnh sản phẩm"
            id="variant-image"
            label="Ảnh variant"
            onChange={(value) =>
              form.setValue("mediaId", value, { shouldDirty: true })
            }
            resourceType="image"
            value={form.watch("mediaId") ?? ""}
          />
          <Button disabled={create.isPending} type="submit">
            <Plus aria-hidden="true" size={17} strokeWidth={1.7} />
            Thêm variant
          </Button>
        </form>
        {Object.keys(form.formState.errors).length > 0 && (
          <p className="form-error" role="alert">
            Vui lòng kiểm tra SKU, màu, size và giá bán.
          </p>
        )}
        {create.error && (
          <p role="alert" className="form-error">
            {errorMessage(create.error)}
          </p>
        )}
      </Surface>
      <Surface className="panel table-panel">
        <QueryState pending={variants.isPending} error={variants.error} />
        {variants.data && (
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Màu / Size</th>
                <th>Giá</th>
                <th>Tồn kho</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {variants.data.items.map((item) => (
                <VariantRow
                  key={item.id}
                  productId={productId}
                  variant={item}
                />
              ))}
            </tbody>
          </table>
        )}
      </Surface>
    </>
  );
}

function VariantRow({
  productId,
  variant,
}: {
  productId: string;
  variant: Variant;
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [price, setPrice] = useState(variant.price);
  const [compareAtPrice, setCompareAtPrice] = useState(
    variant.compareAtPrice ?? 0,
  );
  const [threshold, setThreshold] = useState(variant.lowStockThreshold);
  const update = useMutation({
    mutationFn: () =>
      adminApi.updateVariant(productId, variant.id, {
        price,
        compareAtPrice: compareAtPrice > 0 ? compareAtPrice : null,
        lowStockThreshold: threshold,
      }),
    onSuccess: async () => {
      setEditing(false);
      await queryClient.invalidateQueries({
        queryKey: ["variants", productId],
      });
    },
  });
  const archive = useMutation({
    mutationFn: () => adminApi.archiveVariant(productId, variant.id),
    onSuccess: async () => {
      setConfirmArchive(false);
      await queryClient.invalidateQueries({
        queryKey: ["variants", productId],
      });
    },
  });
  return (
    <tr>
      <td>
        <code>{variant.sku}</code>
      </td>
      <td>
        {variant.color} / {variant.size}
      </td>
      <td>{new Intl.NumberFormat("vi-VN").format(variant.price)} ₫</td>
      <td>
        <InventoryAdjustment variant={variant} />
      </td>
      <td>
        {editing ? (
          <div className="inline-editor">
            <label>
              Giá
              <input
                inputMode="numeric"
                onChange={(event) => setPrice(Number(event.target.value))}
                value={price}
              />
            </label>
            <label>
              Giá so sánh
              <input
                inputMode="numeric"
                onChange={(event) =>
                  setCompareAtPrice(Number(event.target.value))
                }
                value={compareAtPrice || ""}
              />
            </label>
            <label>
              Ngưỡng
              <input
                inputMode="numeric"
                onChange={(event) => setThreshold(Number(event.target.value))}
                value={threshold}
              />
            </label>
            <Button disabled={update.isPending} onClick={() => update.mutate()}>
              Lưu
            </Button>
            <button onClick={() => setEditing(false)} type="button">
              <X aria-hidden="true" size={15} /> Hủy
            </button>
            {update.error && (
              <p className="form-error" role="alert">
                {errorMessage(update.error)}
              </p>
            )}
          </div>
        ) : confirmArchive ? (
          <div className="inline-editor">
            <span>Lưu trữ SKU này?</span>
            <Button
              disabled={archive.isPending}
              onClick={() => archive.mutate()}
            >
              Xác nhận
            </Button>
            <button onClick={() => setConfirmArchive(false)} type="button">
              Hủy
            </button>
            {archive.error && (
              <p className="form-error" role="alert">
                {errorMessage(archive.error)}
              </p>
            )}
          </div>
        ) : (
          <div className="table-actions">
            <button onClick={() => setEditing(true)} type="button">
              <Pencil aria-hidden="true" size={15} /> Sửa
            </button>
            {variant.status !== "ARCHIVED" && (
              <button onClick={() => setConfirmArchive(true)} type="button">
                <Archive aria-hidden="true" size={15} /> Lưu trữ
              </button>
            )}
          </div>
        )}
      </td>
    </tr>
  );
}
