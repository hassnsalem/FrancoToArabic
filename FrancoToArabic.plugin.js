/**
 * @name FrancoToArabic
 * @author You
 * @description Franco → Arabic converter using OpenRouter AI
 * @version 5.8.0
 */

module.exports = (_ => {
    const changeLog = {};

    return !window.BDFDB_Global || (!window.BDFDB_Global.loaded && !window.BDFDB_Global.started) ? class {
        constructor (meta) {for (let key in meta) this[key] = meta[key];}
        getName () {return this.name;}
        getAuthor () {return this.author;}
        getVersion () {return this.version;}
        getDescription () {return `The Library Plugin needed for ${this.name} is missing. Open the Plugin Settings to download it.`;}
        
        downloadLibrary () {
            BdApi.Net.fetch("https://mwittrien.github.io/BetterDiscordAddons/Library/0BDFDB.plugin.js").then(r => {
                if (!r || r.status != 200) throw new Error();
                else return r.text();
            }).then(b => {
                if (!b) throw new Error();
                else return require("fs").writeFile(require("path").join(BdApi.Plugins.folder, "0BDFDB.plugin.js"), b, _ => BdApi.UI.showToast("Finished downloading BDFDB Library", {type: "success"}));
            }).catch(() => {
                BdApi.UI.alert("Error", "Could not download BDFDB Library.");
            });
        }
        
        load () {
            if (!window.BDFDB_Global || !Array.isArray(window.BDFDB_Global.pluginQueue)) window.BDFDB_Global = Object.assign({}, window.BDFDB_Global, {pluginQueue: []});
            if (!window.BDFDB_Global.downloadModal) {
                window.BDFDB_Global.downloadModal = true;
                BdApi.UI.showConfirmationModal("Library Missing", `The Library Plugin needed for ${this.name} is missing. Please click "Download Now" to install it.`, {
                    confirmText: "Download Now",
                    cancelText: "Cancel",
                    onCancel: _ => {delete window.BDFDB_Global.downloadModal;},
                    onConfirm: _ => {
                        delete window.BDFDB_Global.downloadModal;
                        this.downloadLibrary();
                    }
                });
            }
            if (!window.BDFDB_Global.pluginQueue.includes(this.name)) window.BDFDB_Global.pluginQueue.push(this.name);
        }
        start () {this.load();}
        stop () {}
        getSettingsPanel () {
            let template = document.createElement("template");
            template.innerHTML = `<div style="color: var(--text-strong); font-size: 16px;">The Library Plugin needed is missing. Click <a style="font-weight:500;">Download Now</a>.</div>`;
            template.content.firstElementChild.querySelector("a").addEventListener("click", this.downloadLibrary);
            return template.content.firstElementChild;
        }
    } : (([Plugin, BDFDB]) => {

        return class FrancoToArabic extends Plugin {
            onLoad () {
                this.defaults = {
                    general: {
                        useAI: {value: true}
                    }
                };
                this.modulePatches = {
                    after: ["MessageButtons"]
                };
            }
            
            onStart () {
                this.settings = BDFDB.DataUtils.load(this) || {general: {useAI: true}};
                this.apiKey = BdApi.Data.load("FrancoToArabic", "apiKey") || "";
            }
            
            onStop () {
                document.querySelectorAll(".franco-arabic-result").forEach(el => el.remove());
            }

            processMessageButtons (e) {
                if (!e.instance?.props?.message) return;

                let [children, index] = BDFDB.ReactUtils.findParent(e.returnvalue, {
                    props: [["className", BDFDB.disCN.messagebuttons]]
                });
                
                if (index === -1) return;

                children.unshift(BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.TooltipContainer, {
                    key: "franco-arabic",
                    text: "Franco → Arabic",
                    tooltipConfig: {className: BDFDB.disCN.messagetoolbartooltip},
                    children: BDFDB.ReactUtils.createElement("div", {
                        className: BDFDB.disCNS.messagetoolbarhoverbutton + BDFDB.disCN.messagetoolbarbutton,
                        onClick: (event) => {
                            event.stopPropagation();
                            const messageEl = event.currentTarget.closest('[class*="message_"]') || 
                                              event.currentTarget.closest('[class*="messageListItem"]');
                            this.convertMessage(e.instance.props.message, messageEl);
                        },
                        children: BDFDB.ReactUtils.createElement("div", {
                            className: BDFDB.disCNS.messagetoolbaricon + BDFDB.disCN.messagetoolbarbuttoncontent,
                            style: {fontWeight: "bold", fontSize: "15px"},
                            children: "ع"
                        })
                    })
                }));
            }

            async convertMessage(message, messageEl) {
                if (!message?.content) return;

                if (messageEl) messageEl.querySelector(".franco-arabic-result")?.remove();

                const resultDiv = document.createElement("div");
                resultDiv.className = "franco-arabic-result";
                resultDiv.style.cssText = `
                    margin: 6px 0 4px 0;
                    padding: 10px 14px;
                    background: var(--background-secondary);
                    border-radius: 8px;
                    border-left: 4px solid #5865F2;
                    direction: rtl;
                    font-size: 15.5px;
                    color: #dcddde !important;
                    line-height: 1.5;
                    clear: both;
                `;
                resultDiv.innerHTML = `<span style="color:#5865F2;font-size:12px;">جاري التحويل...</span>`;

                if (messageEl) {
                    let insertAfter = messageEl.querySelector('[class*="messageContent"], [class*="markup"], [class*="content"]');
                    if (!insertAfter) {
                        insertAfter = messageEl.querySelector('[class*="message"] [class*="content"]');
                    }
                    if (insertAfter) {
                        insertAfter.parentNode.insertBefore(resultDiv, insertAfter.nextSibling);
                    } else {
                        messageEl.appendChild(resultDiv);
                    }
                }

                try {
                    const { text: arabic, model } = await this.convert(message.content);

                    resultDiv.innerHTML = `
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                            <span style="color:#5865F2;font-size:12px;font-weight:600;">
                                عربي ← <span style="color:#b9bbbe;font-weight:400;">(${model})</span>
                            </span>
                            <button class="copy-btn" style="background:none;border:none;color:#5865F2;cursor:pointer;font-size:12px;">نسخ</button>
                        </div>
                        <div style="white-space:pre-wrap; color: #dcddde !important;">${arabic}</div>
                    `;

                    resultDiv.querySelector(".copy-btn").onclick = () => {
                        navigator.clipboard.writeText(arabic);
                        BDFDB.NotificationUtils.toast("تم النسخ!", {type: "success"});
                    };
                } catch (err) {
                    console.error(err);
                    const fallback = this.convertFranco(message.content);

                    resultDiv.innerHTML = `
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                            <span style="color:#faa61a;font-size:12px;font-weight:600;">قواعد (كل النماذج فشلت) ←</span>
                            <button class="copy-btn" style="background:none;border:none;color:#5865F2;cursor:pointer;font-size:12px;">نسخ</button>
                        </div>
                        <div style="white-space:pre-wrap; color: #dcddde !important; margin-bottom: 8px;">${fallback}</div>
                        <div style="font-size:11px; color:#ed4245; direction:ltr; text-align:left; background:rgba(237,66,69,0.1); padding:6px 8px; border-radius:4px;">
                            <strong>Failed Models:</strong><br>
                            ${err.message.replace(/\n/g, "<br>")}
                        </div>
                    `;

                    resultDiv.querySelector(".copy-btn").onclick = () => {
                        navigator.clipboard.writeText(fallback);
                        BDFDB.NotificationUtils.toast("تم النسخ!", {type: "success"});
                    };
                }
            }

            async convert(text) {
                if (this.settings.general?.useAI !== false && this.apiKey) {
                    return await this.convertWithAI(text);
                }
                return {
                    text: this.convertFranco(text),
                    model: "Rules"
                };
            }

            async convertWithAI(text) {
                const models = [
                    "google/gemma-2-9b-it:free",
                    "meta-llama/llama-3.2-3b-instruct:free",
                    "meta-llama/llama-3.1-8b-instruct:free",
                    "qwen/qwen2.5-7b-instruct:free",
                    "qwen/qwen3-8b:free",
                    "microsoft/phi-3-mini-128k-instruct:free",
                    "openrouter/free"
                ];

                const failed = [];

                for (const model of models) {
                    try {
                        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                            method: "POST",
                            headers: {
                                "Authorization": `Bearer ${this.apiKey}`,
                                "HTTP-Referer": "https://discord.com",
                                "X-Title": "FrancoToArabic",
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                model: model,
                                temperature: 0.1,
                                max_tokens: 1000,
                                messages: [
                                    {
                                        role: "system",
                                        content: `You are an expert converter from Arabizi (Franco-Arabic) to proper Arabic script.
Convert the user's text from Franco/Arabizi into correct Arabic.
- Keep the original meaning and dialect
- Do not translate to English
- Do not add any explanation
- Return ONLY the Arabic text`
                                    },
                                    {
                                        role: "user",
                                        content: text
                                    }
                                ]
                            })
                        });

                        if (!res.ok) {
                            const errText = await res.text();
                            throw new Error(`${res.status}`);
                        }

                        const data = await res.json();
                        const result = data?.choices?.[0]?.message?.content?.trim();

                        if (result && result.length > 2) {
                            return {
                                text: result,
                                model: model.split("/").pop().replace(":free", "")
                            };
                        }

                        throw new Error("Empty response");
                    } catch (err) {
                        const shortName = model.split("/").pop().replace(":free", "");
                        failed.push(`${shortName} → ${err.message}`);
                        console.warn(`Model failed: ${model}`, err.message);
                    }
                }

                throw new Error(failed.join("\n"));
            }

            convertFranco(text) {
                const map = [
                    ["sh", "ش"], ["Sh", "ش"], ["SH", "ش"],
                    ["kh", "خ"], ["Kh", "خ"], ["KH", "خ"],
                    ["th", "ث"], ["Th", "ث"], ["TH", "ث"],
                    ["dh", "ذ"], ["Dh", "ذ"], ["DH", "ذ"],
                    ["gh", "غ"], ["Gh", "غ"], ["GH", "غ"],
                    ["aa", "ا"], ["ee", "ي"], ["oo", "و"], ["ou", "و"], ["ei", "ي"],
                    ["3'", "غ"], ["6'", "ظ"], ["9'", "ض"], ["7'", "ح"],
                    ["2", "ء"], ["3", "ع"], ["5", "خ"], ["6", "ط"], ["7", "ح"], ["8", "ق"], ["9", "ص"],
                    ["a", "ا"], ["A", "ا"],
                    ["b", "ب"], ["B", "ب"],
                    ["t", "ت"], ["T", "ت"],
                    ["j", "ج"], ["J", "ج"],
                    ["d", "د"], ["D", "د"],
                    ["r", "ر"], ["R", "ر"],
                    ["z", "ز"], ["Z", "ز"],
                    ["s", "س"], ["S", "س"],
                    ["f", "ف"], ["F", "ف"],
                    ["q", "ق"], ["Q", "ق"],
                    ["k", "ك"], ["K", "ك"],
                    ["l", "ل"], ["L", "ل"],
                    ["m", "م"], ["M", "م"],
                    ["n", "ن"], ["N", "ن"],
                    ["h", "ه"], ["H", "ه"],
                    ["w", "و"], ["W", "و"],
                    ["y", "ي"], ["Y", "ي"],
                    ["'", "ء"],
                    ["g", "ج"], ["G", "ج"]
                ];

                map.sort((a, b) => b[0].length - a[0].length);

                let result = text;
                for (const [franco, arabic] of map) {
                    const escaped = franco.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                    result = result.replace(new RegExp(escaped, "g"), arabic);
                }

                return result;
            }

            getSettingsPanel (collapseStates = {}) {
                return BDFDB.PluginUtils.createSettingsPanel(this, {
                    collapseStates: collapseStates,
                    children: _ => {
                        return [
                            BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.SettingsSaveItem, {
                                type: "Switch",
                                plugin: this,
                                keys: ["general", "useAI"],
                                label: "Use AI (OpenRouter)",
                                value: this.settings.general?.useAI !== false
                            }),
                            BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.FormItem, {
                                title: "OpenRouter API Key",
                                children: BDFDB.ReactUtils.createElement(BDFDB.LibraryComponents.TextInput, {
                                    value: this.apiKey,
                                    type: "password",
                                    onChange: value => {
                                        this.apiKey = value;
                                        BdApi.Data.save("FrancoToArabic", "apiKey", value);
                                    }
                                })
                            })
                        ];
                    }
                });
            }
        };
    })(window.BDFDB_Global.PluginUtils.buildPlugin(changeLog));
})();
