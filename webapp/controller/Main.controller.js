sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"sap/m/MessageToast",
	"sap/ui/core/format/NumberFormat",
	"sap/ui/core/format/DateFormat"
], (Controller, Filter, FilterOperator, MessageToast, NumberFormat, DateFormat) => {
	"use strict";

	const OPEN_STATUSES = ["Pending", "Approved", "Ordered", "InTransit", "Overdue"];

	const oCurrencyFormat = NumberFormat.getCurrencyInstance({ maxFractionDigits: 0, currencyCode: false });
	const oShortCurrencyFormat = NumberFormat.getCurrencyInstance({ style: "short", currencyCode: false });
	const oDateFormat = DateFormat.getDateInstance({ pattern: "d MMM yyyy" });
	const oIsoDateFormat = DateFormat.getDateInstance({ pattern: "yyyy-MM-dd" });

	return Controller.extend("demo.po.bento.controller.Main", {

		onInit() {
			this._search = "";
			this._statusKey = "All";

			// The JSON model from the manifest loads asynchronously; derive the dashboard figures once it is there.
			// Use the component's model directly: during onInit the view is not yet attached to the component.
			const oModel = this._model = this.getOwnerComponent().getModel();
			oModel.dataLoaded().then(() => {
				this._recalculate();
				const aOrders = oModel.getProperty("/orders");
				this._select(aOrders.find((o) => o.status === "Overdue") || aOrders[0]);
			});
		},

		/* =========================================================== */
		/* Formatters (used from text content and attributes)          */
		/* =========================================================== */

		formatCurrency(fValue) {
			return fValue == null ? "" : "€ " + oCurrencyFormat.format(fValue);
		},

		formatShortCurrency(fValue) {
			return fValue == null ? "" : "€ " + oShortCurrencyFormat.format(fValue);
		},

		formatDate(sIso) {
			return sIso ? oDateFormat.format(oIsoDateFormat.parse(sIso)) : "";
		},

		formatPercent(fValue) {
			return fValue == null ? "" : Math.round(fValue) + " %";
		},

		formatRating(fRating) {
			return fRating == null ? "" : "★ " + fRating.toFixed(1);
		},

		formatQuantity(fQuantity, sUnit) {
			return fQuantity + " " + sUnit;
		},

		/* =========================================================== */
		/* Event handlers                                              */
		/* =========================================================== */

		// sap.m.SearchField (liveChange)
		onSearch(oEvent) {
			this._search = oEvent.getParameter("newValue") ?? oEvent.getParameter("query") ?? "";
			this._applyFilters();
		},

		// sap.m.SegmentedButton (selectionChange)
		onStatusChange(oEvent) {
			this._statusKey = oEvent.getParameter("item").getKey();
			this._applyFilters();
		},

		// native <article> click (also fired when its inner native <button> is clicked)
		onOrderPress(oEvent) {
			const oOrder = oEvent.getSource().getBindingContext().getObject();
			this._select(oOrder);
		},

		// sap.m.Button inside the approval queue, which is a native <ul> bound via "children"
		onApprove(oEvent) {
			this._setStatus(oEvent.getSource().getBindingContext(), "Approved", "Approved");
		},

		onReject(oEvent) {
			this._setStatus(oEvent.getSource().getBindingContext(), "Rejected", "Rejected");
		},

		// native <button> click
		onShuffle() {
			const oModel = this._model;
			const aSpend = oModel.getProperty("/monthlySpend").map((m) => ({
				...m,
				amount: Math.round(m.amount * (0.75 + Math.random() * 0.5) / 100) * 100
			}));
			oModel.setProperty("/monthlySpend", aSpend);
			this._recalculate();
			MessageToast.show("Spend trend refreshed with random numbers");
		},

		/* =========================================================== */
		/* Internal helpers                                            */
		/* =========================================================== */

		_setStatus(oContext, sStatus, sText) {
			const oModel = oContext.getModel();
			let sPath = oContext.getPath();
			const sId = oModel.getProperty(sPath + "/id");
			// Replace the array instead of patching one field in place. A filtered JSONListBinding
			// (like the approval queue) only re-applies its filters when it sees new data.
			oModel.setProperty("/orders", oModel.getProperty("/orders").map((o) =>
				o.id === sId ? { ...o, status: sStatus, statusText: sText } : o));
			sPath = "/orders/" + oModel.getProperty("/orders").findIndex((o) => o.id === sId);
			this._recalculate();
			this._applyFilters();
			if (oModel.getProperty("/selected/id") === sId) {
				this._select(oModel.getProperty(sPath));
			}
			MessageToast.show(`PO ${sId} ${sText.toLowerCase()}`);
		},

		_select(oOrder) {
			const oModel = this._model;
			const oSupplier = oModel.getProperty("/suppliers").find((s) => s.id === oOrder.supplierId);
			oModel.setProperty("/selected", { ...oOrder, supplierDetails: oSupplier });
		},

		_applyFilters() {
			const aFilters = [];
			if (this._statusKey !== "All") {
				aFilters.push(new Filter("status", FilterOperator.EQ, this._statusKey));
			}
			if (this._search) {
				aFilters.push(new Filter({
					filters: [
						new Filter("id", FilterOperator.Contains, this._search),
						new Filter("supplier", FilterOperator.Contains, this._search),
						new Filter("buyer", FilterOperator.Contains, this._search),
						new Filter("category", FilterOperator.Contains, this._search)
					],
					and: false
				}));
			}
			// The PO grid is a native <div> whose "children" aggregation is bound to /orders
			const oBinding = this.byId("orderGrid").getBinding("children");
			oBinding.filter(aFilters.length ? new Filter({ filters: aFilters, and: true }) : []);
			this._model.setProperty("/visibleCount", oBinding.getLength());
		},

		_recalculate() {
			const oModel = this._model;
			const aOrders = oModel.getProperty("/orders");
			const aOpen = aOrders.filter((o) => OPEN_STATUSES.includes(o.status));
			const aDone = aOrders.filter((o) => o.status === "Delivered");
			const oBudget = oModel.getProperty("/budget");

			// KPI tiles
			const iOverdue = aOrders.filter((o) => o.status === "Overdue").length;
			oModel.setProperty("/kpi", {
				openCount: aOpen.length,
				openValue: aOpen.reduce((s, o) => s + o.netAmount, 0),
				pendingCount: aOrders.filter((o) => o.status === "Pending").length,
				overdueCount: iOverdue,
				onTimeRate: aDone.length ? (aDone.length / (aDone.length + iOverdue)) * 100 : 0,
				budgetUsed: (oBudget.spent / oBudget.total) * 100,
				budgetLeft: oBudget.total - oBudget.spent
			});

			// Status breakdown
			const aStatuses = oModel.getProperty("/statusFilters").filter((s) => s.key !== "All");
			oModel.setProperty("/statusSummary", aStatuses.map((s) => {
				const iCount = aOrders.filter((o) => o.status === s.key).length;
				return { ...s, count: iCount, max: aOrders.length };
			}));

			// Spend per category (drives native <meter> elements)
			const mCategory = {};
			aOrders.forEach((o) => { mCategory[o.category] = (mCategory[o.category] || 0) + o.netAmount; });
			const fCategoryMax = Math.max(...Object.values(mCategory));
			oModel.setProperty("/categorySpend", Object.entries(mCategory)
				.map(([category, amount]) => ({ category, amount, max: fCategoryMax }))
				.sort((a, b) => b.amount - a.amount));

			// Monthly spend (drives vertical native <progress> bars)
			const aSpend = oModel.getProperty("/monthlySpend");
			const fSpendMax = Math.max(...aSpend.map((m) => m.amount));
			oModel.setProperty("/monthlySpend", aSpend.map((m) => ({ ...m, max: fSpendMax })));
			oModel.setProperty("/spendTotal", aSpend.reduce((s, m) => s + m.amount, 0));

			// Suppliers ranked by order volume
			oModel.setProperty("/topSuppliers", oModel.getProperty("/suppliers").map((s) => {
				const aSupplierOrders = aOrders.filter((o) => o.supplierId === s.id);
				return {
					...s,
					orderCount: aSupplierOrders.length,
					volume: aSupplierOrders.reduce((sum, o) => sum + o.netAmount, 0)
				};
			}).sort((a, b) => b.volume - a.volume));

			// Upcoming deliveries
			oModel.setProperty("/upcoming", aOrders
				.filter((o) => ["Ordered", "InTransit"].includes(o.status))
				.sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate))
				.slice(0, 5));

			oModel.setProperty("/visibleCount", oModel.getProperty("/visibleCount") ?? aOrders.length);
		}
	});
});
