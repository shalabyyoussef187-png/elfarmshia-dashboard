import { useEffect, useState } from "react";
import api from "../../api/axios";
import { useToast } from "../../components/ToastContext";
import {
  DEFAULT_BRANDS,
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
} from "../../data/defaultData";

export interface Product {
  _id: string;          // normalised from `id` after fetch
  id?: string;          // raw field returned by the API
  name: string;
  price: number;
  description?: string;
  features?: string;
  usageInstructions?: string;
  warnings?: string;
  productInfo?: string;
  category: { _id: string; name: string } | string | null;
  brand: { _id: string; name: string } | string | null;
  image?: { url: string; fileId: string; thumbnailUrl: string };
  image2?: { url: string; fileId: string; thumbnailUrl: string };
  image3?: { url: string; fileId: string; thumbnailUrl: string };
  isOffer?: boolean;
  offerDiscountPercent?: number;
  offerDiscountAmount?: number;
  isBestSeller?: boolean;
  isAvailable?: boolean;
  hidden?: boolean;
  quantity?: number;
}

export interface Category {
  _id: string;
  name: string;
}

export interface Brand {
  _id: string;
  name: string;
}

export const getName = (c: { _id: string; name: string } | string | null | undefined): string =>
  c == null ? "" : typeof c === "object" ? c.name : c;

export type ProductsViewMode = "table" | "cards";

export const VIEW_STORAGE_KEY = "pharma-products-view";

export type ProductsFilterType = "" | "offer" | "bestseller";

export function useProductsPage() {
  const toast = useToast();
  const [filterType, setFilterType] = useState<ProductsFilterType>("");
  const isOfferFilter = filterType === "offer";
  const isBestsellerFilter = filterType === "bestseller";

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({
    name: "",
    price: "",
    description: "",
    features: "",
    usageInstructions: "",
    warnings: "",
    productInfo: "",
    category: "",
    brand: "",
    isOffer: false,
    offerDiscountPercent: "",
    offerDiscountAmount: "",
    isBestSeller: false,
    isAvailable: true,
    quantity: "",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageFile2, setImageFile2] = useState<File | null>(null);
  const [imageFile3, setImageFile3] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterBrand, setFilterBrand] = useState("");
  // فلتر الظهور: كل المنتجات / الظاهرة فقط / المخفية فقط
  const [filterVisibility, setFilterVisibility] = useState<"" | "visible" | "hidden">("");
  // تحديد مجموعة منتجات للإخفاء/الإظهار الجماعي
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ProductsViewMode>(() => {
    try {
      const v = localStorage.getItem(VIEW_STORAGE_KEY);
      return v === "cards" || v === "table" ? v : "table";
    } catch {
      return "table";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, viewMode);
    } catch {
      /* ignore */
    }
  }, [viewMode]);

  const [isMdUp, setIsMdUp] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 768px)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => setIsMdUp(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const layoutMode: ProductsViewMode = isMdUp ? viewMode : "cards";

  const fetchAll = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      params.page = String(currentPage);
      params.limit = String(itemsPerPage);
      params.search = search;
      if (filterCategory) params.category = filterCategory;
      if (filterBrand) params.brand = filterBrand;
      if (isOfferFilter) params.isOffer = "true";
      if (isBestsellerFilter) params.isBestSeller = "true";
      if (filterVisibility === "visible") params.hidden = "false";
      if (filterVisibility === "hidden") params.hidden = "true";

      // لوحة التحكم بتحتاج تشوف المنتجات المخفية كمان
      const endpoint = "/products/admin/all";
      const [p, c, b] = await Promise.all([
        api.get(endpoint, { params }),
        api.get("/categories", { params: { limit: 1000 } }),
        api.get("/brands", { params: { limit: 1000 } }),
      ]);
      let data = Array.isArray(p.data) ? p.data : p.data.data || [];
      if (isOfferFilter) data = data.filter((x: Product) => x.isOffer);
      if (isBestsellerFilter) data = data.filter((x: Product) => x.isBestSeller);
      const pagination = p.data?.pagination || {};
      const totalCount =
        pagination.total ?? pagination.count ?? p.data?.total ?? null;
      const knownPageCount =
        pagination.pages ?? pagination.totalPages ?? p.data?.pages;
      const pageCount =
        typeof knownPageCount === "number"
          ? knownPageCount
          : typeof totalCount === "number"
            ? Math.max(1, Math.ceil(totalCount / itemsPerPage))
            : data.length >= itemsPerPage
              ? currentPage + 1
              : currentPage;
      // Normalize: API returns `id`, map it to `_id` so all code uses one field
      // Also map imageUrl/imageUrl2/imageUrl3 to image objects
      data = data.map((x: any) => ({
        ...x,
        _id: x._id || x.id || "",
        hidden: x.hidden === true,
        image:  x.image  || (x.imageUrl  ? { url: x.imageUrl,  fileId: x.imageFileId,  thumbnailUrl: x.imageThumbnailUrl  } : undefined),
        image2: x.image2 || (x.imageUrl2 ? { url: x.imageUrl2, fileId: x.imageFileId2, thumbnailUrl: x.imageThumbnailUrl2 } : undefined),
        image3: x.image3 || (x.imageUrl3 ? { url: x.imageUrl3, fileId: x.imageFileId3, thumbnailUrl: x.imageThumbnailUrl3 } : undefined),
      }));

      setProducts(data);


      setPages(pageCount);
      setTotal(totalCount);
      setCategories(Array.isArray(c.data) ? c.data : c.data.data || []);
      setBrands(Array.isArray(b.data) ? b.data : b.data.data || []);
    } catch (e) {
      console.error(e);
      setProducts(DEFAULT_PRODUCTS);
      setCategories(DEFAULT_CATEGORIES);
      setBrands(DEFAULT_BRANDS);
      setPages(1);
      setTotal(DEFAULT_PRODUCTS.length);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
  }, [
    filterCategory,
    filterBrand,
    currentPage,
    search,
    isOfferFilter,
    isBestsellerFilter,
    filterVisibility,
  ]);
  useEffect(() => {
    setCurrentPage(1);
  }, [filterCategory, filterBrand, search, filterType, filterVisibility]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: "",
      price: "",
      description: "",
      features: "",
      usageInstructions: "",
      warnings: "",
      productInfo: "",
      category: "",
      brand: "",
      isOffer: false,
      offerDiscountPercent: "",
      offerDiscountAmount: "",
      isBestSeller: false,
      isAvailable: true,
      quantity: "",
    });
    setImageFile(null);
    setImageFile2(null);
    setImageFile3(null);
    setShowModal(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      price: String(p.price),
      description: p.description ?? "",
      features: p.features ?? "",
      usageInstructions: p.usageInstructions ?? "",
      warnings: p.warnings ?? "",
      productInfo: p.productInfo ?? "",
      category: getName(p.category),
      brand: getName(p.brand),
      isOffer: p.isOffer ?? false,
      offerDiscountPercent: String(p.offerDiscountPercent ?? ""),
      offerDiscountAmount: String(p.offerDiscountAmount ?? ""),
      isBestSeller: p.isBestSeller ?? false,
      isAvailable: p.isAvailable ?? true,
      quantity: String(p.quantity ?? ""),
    });
    setImageFile(null);
    setImageFile2(null);
    setImageFile3(null);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.price) return;

    // Guard: editing mode requires a valid id
    if (editing && !editing._id) {
      toast.error("تعذر حفظ التعديل", "معرف المنتج غير متاح.");
      return;
    }

    const formData = new FormData();
    formData.append("name", form.name.trim());
    formData.append("price", String(Number(form.price)));
    if (form.description) formData.append("description", form.description.trim());
    if (form.features) formData.append("features", form.features.trim());
    if (form.usageInstructions) formData.append("usageInstructions", form.usageInstructions.trim());
    if (form.warnings) formData.append("warnings", form.warnings.trim());
    if (form.productInfo) formData.append("productInfo", form.productInfo.trim());
    if (form.category) formData.append("category", form.category);
    if (form.brand) formData.append("brand", form.brand);
    if (imageFile) formData.append("image", imageFile);
    if (imageFile2) formData.append("image2", imageFile2);
    if (imageFile3) formData.append("image3", imageFile3);

    // Offer & BestSeller fields
    formData.append("isOffer", String(form.isOffer));
    formData.append("isBestSeller", String(form.isBestSeller));
    if (form.isOffer && form.offerDiscountPercent)
      formData.append("offerDiscountPercent", form.offerDiscountPercent);
    if (form.isOffer && form.offerDiscountAmount)
      formData.append("offerDiscountAmount", form.offerDiscountAmount);

    // Warehouse & Products fields — quantity must always be a whole integer
    formData.append("isAvailable", String(form.isAvailable));
    const qty = form.quantity !== "" ? Math.floor(Number(form.quantity)) : 0;
    formData.append("quantity", String(qty));

    try {
      if (editing) {
        await api.put(`/products/${editing._id}`, formData);
      } else {
        await api.post("/products", formData);
      }
      setShowModal(false);
      await fetchAll();
    } catch (e) {
      console.error(e);
      toast.error("تعذر حفظ المنتج", "تحقق من الاتصال أو حاول مرة أخرى.");
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await toast.confirm({
      title: "حذف المنتج؟",
      description: "سيتم إزالة المنتج نهائياً من النظام.",
      confirmLabel: "حذف",
      cancelLabel: "إلغاء",
    });
    if (!ok) return;
    if (!id) {
      toast.error("تعذر حذف المنتج", "معرف المنتج غير متاح.");
      return;
    }
    try {
      await api.delete(`/products/${id}`);
      await fetchAll();
      toast.success("تم حذف المنتج");
    } catch (e) {
      console.error(e);
      toast.error("تعذر حذف المنتج", "تحقق من الاتصال أو حاول مرة أخرى.");
    }
  };




  const clearFilters = () => {
    setFilterCategory("");
    setFilterBrand("");
    setSearch("");
    setFilterType("");
    setFilterVisibility("");
    setSelectedIds([]);
  };

  // إخفاء/إظهار منتج واحد
  const toggleHidden = async (id: string, hidden: boolean) => {
    if (!id) {
      toast.error("تعذر تحديث المنتج", "معرف المنتج غير متاح.");
      return;
    }
    try {
      await api.patch(`/products/${id}/hidden`, { hidden });
      await fetchAll();
      toast.success(hidden ? "تم إخفاء المنتج من المتجر" : "تم إظهار المنتج في المتجر");
    } catch (e) {
      console.error(e);
      toast.error("تعذر تحديث حالة الظهور", "تحقق من الاتصال أو حاول مرة أخرى.");
    }
  };

  const toggleSelected = (id: string) => {
    if (!id) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const clearSelection = () => setSelectedIds([]);

  const selectAllVisible = () => {
    const ids = products.map((p) => p._id).filter(Boolean);
    setSelectedIds(ids);
  };

  // إخفاء/إظهار مجموعة منتجات مرة واحدة
  const bulkSetHidden = async (hidden: boolean) => {
    const ids = selectedIds.filter(Boolean);
    if (ids.length === 0) {
      toast.error("اختار منتجات الأول", "حدد منتج واحد على الأقل.");
      return;
    }
    const ok = await toast.confirm({
      title: hidden ? `إخفاء ${ids.length} منتج؟` : `إظهار ${ids.length} منتج؟`,
      description: hidden
        ? "المنتجات هتختفي من المتجر (مش هتتحذف) وتقدر ترجعها في أي وقت."
        : "المنتجات هترجع تظهر في المتجر تاني.",
      confirmLabel: hidden ? "إخفاء" : "إظهار",
      cancelLabel: "إلغاء",
    });
    if (!ok) return;
    try {
      const res = await api.post("/products/bulk-hidden", { ids, hidden });
      const count = res.data?.data?.count ?? ids.length;
      setSelectedIds([]);
      await fetchAll();
      toast.success(
        hidden ? `تم إخفاء ${count} منتج` : `تم إظهار ${count} منتج`,
      );
    } catch (e) {
      console.error(e);
      toast.error("تعذر تحديث المجموعة", "تحقق من الاتصال أو حاول مرة أخرى.");
    }
  };

  const handleDeleteImage = async (id: string, slot: 1 | 2 | 3) => {
    const ok = await toast.confirm({
      title: `حذف الصورة ${slot === 1 ? "الرئيسية" : slot === 2 ? "الثانية" : "الثالثة"}؟`,
      description: "سيتم إزالة الصورة نهائياً من المنتج.",
      confirmLabel: "حذف",
      cancelLabel: "إلغاء",
    });
    if (!ok) return;
    try {
      await api.delete(`/products/${id}/image?slot=${slot}`);
      await fetchAll();
      toast.success("تم حذف الصورة");
    } catch (e) {
      console.error(e);
      toast.error("تعذر حذف الصورة", "تحقق من الاتصال أو حاول مرة أخرى.");
    }
  };

  const hasFilter = Boolean(
    filterCategory || filterBrand || search || filterType || filterVisibility,
  );
  const currentProducts = products;

  return {
    products: currentProducts,
    filterType,
    setFilterType,
    categories,
    brands,
    loading,
    showModal,
    setShowModal,
    editing,
    form,
    setForm,
    imageFile,
    setImageFile,
    imageFile2,
    setImageFile2,
    imageFile3,
    setImageFile3,
    search,
    setSearch,
    filterCategory,
    setFilterCategory,
    filterBrand,
    setFilterBrand,
    filterVisibility,
    setFilterVisibility,
    selectedIds,
    toggleSelected,
    clearSelection,
    selectAllVisible,
    toggleHidden,
    bulkSetHidden,
    currentPage,
    setCurrentPage,
    pages,
    total,
    viewMode,
    setViewMode,
    layoutMode,
    hasFilter,
    clearFilters,
    openAdd,
    openEdit,
    handleSave,
    handleDelete,
    handleDeleteImage,
  };
}
