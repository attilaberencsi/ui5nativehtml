sap.ui.define([
	"sap/ui/core/UIComponent",
	"sap/base/security/URLListValidator"
], (UIComponent, URLListValidator) => {
	"use strict";

	return UIComponent.extend("demo.po.bento.Component", {
		metadata: {
			manifest: "json",
			interfaces: ["sap.ui.core.IAsyncContentCreation"]
		},

		init(...args) {
			// sap.html checks URL attributes (href, src, action, ...) with the URLListValidator,
			// like sap.m.Link does. The supplier contact uses <a href="mailto:...">, so allow that
			// scheme explicitly. Without this, the anchor renders without an href.
			// Adding an entry switches the validator to allow-list mode, so http(s) are listed too.
			URLListValidator.add("https");
			URLListValidator.add("http");
			URLListValidator.add("mailto");

			UIComponent.prototype.init.apply(this, args);
		}
	});
});
