/* 离线体验版客服引擎：不启动后端时，在浏览器本地完成常见问答 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.createOfflineAgent = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var ORDERS = {
    "ORD-20260701-001": {
      customer: "张明",
      status: "已发货",
      payment: "已支付（微信支付）",
      items: [["无线蓝牙耳机 Pro", 1, 299], ["USB-C 快充数据线", 2, 29.9]],
      total: 358.8,
      address: "北京市朝阳区三里屯街道幸福路88号",
      logisticsId: "LOG-SF-9876543210"
    },
    "ORD-20260702-002": {
      customer: "李芳",
      status: "已签收",
      payment: "已支付（支付宝）",
      after: "退款申请中",
      items: [["智能手表 S3", 1, 899]],
      total: 899,
      address: "上海市浦东新区张江高科技园区碧波路518号",
      logisticsId: "LOG-YT-1234567890"
    },
    "ORD-20260702-003": {
      customer: "王强",
      status: "待付款",
      payment: "未支付",
      items: [["家用空气炸锅 4.5L", 1, 459]],
      total: 459,
      address: "广东省深圳市南山区科技园南区中兴大厦12层",
      logisticsId: null
    },
    "ORD-20260701-004": {
      customer: "赵雪",
      status: "已签收",
      payment: "已支付（花呗分期）",
      items: [["机械键盘 K8 Pro", 1, 649], ["人体工学鼠标", 1, 199]],
      total: 848,
      address: "浙江省杭州市西湖区文三路478号华星时代广场",
      logisticsId: "LOG-SF-5551234567"
    }
  };

  var SHIPMENTS = {
    "LOG-SF-9876543210": {
      carrier: "顺丰速运", tracking: "SF9876543210", status: "运输中",
      route: "广东省深圳市宝安区 → 北京市朝阳区", current: "广州中转中心",
      eta: "2026-07-04", notes: "",
      nodes: [
        ["2026-07-02T08:00:00", "已揽收", "深圳宝安集散中心"],
        ["2026-07-02T12:30:00", "运输中", "广州中转中心"],
        ["2026-07-03T06:00:00", "预计到达", "北京分拨中心"]
      ]
    },
    "LOG-YT-1234567890": {
      carrier: "圆通速递", tracking: "YT1234567890", status: "已签收",
      route: "浙江省杭州市余杭区 → 上海市浦东新区", current: "已签收",
      eta: "2026-06-30", notes: "本人签收",
      nodes: [
        ["2026-06-28T15:00:00", "已揽收", "杭州余杭集散中心"],
        ["2026-06-29T09:00:00", "运输中", "上海分拨中心"],
        ["2026-06-30T14:20:00", "已签收", "浦东新区碧波路518号"]
      ]
    },
    "LOG-SF-5551234567": {
      carrier: "顺丰速运", tracking: "SF5551234567", status: "已签收",
      route: "广东省深圳市南山区 → 浙江省杭州市西湖区", current: "已签收",
      eta: "2026-07-02", notes: "前台代收",
      nodes: [
        ["2026-07-01T17:00:00", "已揽收", "深圳南山集散中心"],
        ["2026-07-02T08:00:00", "运输中", "杭州分拨中心"],
        ["2026-07-02T11:30:00", "已签收", "西湖区文三路478号"]
      ]
    }
  };

  var PRODUCTS = [
    {
      id: "PROD-101", name: "无线蓝牙耳机 Pro", price: "299 元", warranty: "12 个月",
      aliases: ["无线蓝牙耳机", "蓝牙耳机", "耳机", "PROD-101"],
      text: "声悦品牌旗舰级真无线降噪耳机，蓝牙 5.3，主动降噪深度 -42dB，单次续航 8 小时、含充电仓 36 小时，IPX5 防水，支持无线充电和 LDAC 编码，单耳 5.2g；包装含耳机×2、充电仓、USB-C 充电线、硅胶耳塞×3 对、说明书。"
    },
    {
      id: "PROD-500", name: "快充移动电源 20000mAh", price: "199 元", warranty: "12 个月",
      aliases: ["移动电源", "充电宝", "PROD-500"],
      text: "倍能品牌 20000mAh（74Wh）大容量移动电源，支持 65W 双向快充，可同时给三台设备充电，支持 PD 3.0/QC 4.0+/SCP/FCP，符合民航规定可随身携带登机（不可托运）；包装含移动电源、USB-C to USB-C 数据线、说明书。"
    },
    {
      id: "PROD-310", name: "智能手表 S3", price: "899 元", warranty: "24 个月",
      aliases: ["智能手表", "手表", "S3", "PROD-310"],
      text: "星联品牌全功能健康监测智能手表，1.5 英寸 AMOLED（454×454），典型使用续航 14 天、重度 7 天，5ATM 防水（50 米），支持心率、血氧、睡眠、压力、女性健康监测，100+ 运动模式，内置 GPS+GLONASS+北斗，兼容 Android 8.0+/iOS 14.0+；包装含主机、硅胶表带、磁吸充电底座、说明书。"
    },
    {
      id: "PROD-205", name: "USB-C 快充数据线", price: "29.90 元", warranty: "12 个月",
      aliases: ["USB-C 快充数据线", "USB-C 数据线", "快充数据线", "数据线", "PROD-205"],
      text: "USB-C to USB-C 接口，1 米编织线身，支持充电和高速数据传输，适配支持 USB-C 接口的手机、平板、耳机充电仓等设备；包装含数据线×1。"
    },
    {
      id: "PROD-420", name: "家用空气炸锅 4.5L", price: "459 元", warranty: "12 个月",
      aliases: ["家用空气炸锅", "空气炸锅", "炸锅", "PROD-420"],
      text: "4.5L 大容量，额定功率 1400W，控温范围 80-200°C，定时 0-60 分钟，可拆卸不粘涂层炸篮，方便清洗；包装含空气炸锅主机、可拆卸炸篮、说明书。"
    },
    {
      id: "PROD-150", name: "机械键盘 K8 Pro", price: "649 元", warranty: "12 个月",
      aliases: ["机械键盘", "键盘", "K8 Pro", "K8", "PROD-150"],
      text: "87 键配列，支持有线/蓝牙/2.4G 无线三模，机械轴支持热插拔，PBT 键帽，RGB 背光，兼容 Windows/macOS/Android/iOS；包装含键盘、USB-C 数据线、2.4G 接收器、拔键拔轴器、说明书。"
    },
    {
      id: "PROD-151", name: "人体工学鼠标", price: "199 元", warranty: "12 个月",
      aliases: ["人体工学鼠标", "鼠标", "PROD-151"],
      text: "支持 2.4G 无线/蓝牙/有线三模连接，DPI 800-4000 可调，6 个按键（含侧键），右手人体工学握持设计，长时间办公更舒适；包装含鼠标、USB-C 数据线、2.4G 接收器、说明书。"
    }
  ];

  var GREETINGS = [
    "亲，您好呀！我是智售管家售后客服小智～订单、物流、售后或者商品问题都可以跟我说哦。",
    "亲，在的呢！您遇到什么问题尽管跟我说，我尽力帮您处理哈～",
    "亲，您好！很高兴为您服务呀，您是想查订单、查物流，还是咨询售后呢？"
  ];

  var SOOTHES = [
    "亲，先消消气呀，让您有这样的感受真的很抱歉。方便跟我说说是哪里让您不满意吗？我马上帮您处理哦。",
    "亲，您的心情我特别理解呢，遇到不顺心的事确实让人着急。您能跟我说说是哪个环节出了问题吗？我认真帮您看哈。",
    "亲，听您这么说我也挺揪心的，很抱歉给您带来不好的体验呀。方便告诉我是哪件事让您这么生气吗？我这就帮您想办法哦。",
    "亲，您先别着急哈，您的不满我都记下了呢。能和我说说具体是什么原因让您不满意吗？我一定尽力帮您解决呀。",
    "亲，真的很抱歉让您不开心了呢，您的感受我特别在意。方便讲讲是哪里没做好让您失望了吗？我马上帮您跟进哦。",
    "亲，先缓一缓哈，换作是我遇到这种情况也会着急的呢。您愿意跟我说说具体是什么事吗？我陪您一起把问题弄清楚哦。"
  ];

  var RUDE_RE = /你是什么东西|算什么东西|不是东西|煞笔|傻逼|傻b|(?<![A-Za-z0-9])(?:shabi|sha\s*bi|sb)(?![A-Za-z0-9])|他妈|妈的|卧槽|脑残|智障|神经病|人机|人工智障|滚蛋|滚开|闭嘴|放屁|去死|垃圾(?:客服|服务|东西|玩意|人机|机器人|店铺|商家|系统)|(?:客服|服务|你们|这店|商家).{0,4}垃圾|(?:你是|你就是|你个).{0,3}垃圾|气死|态度差|什么态度|敷衍|糊弄|坑人|为什么不告诉|怎么不告诉/i;
  var EMOTION_RE = /无语|服了|呵呵|就这|太失望|失望|太差|很差|差劲|着急|急死|催一下|太慢了|等了好几天|怎么还没|还没收到|还没发货|什么破|破服务|过分|气人|恼火|烦死|糟心|委屈|呜呜|哭了|心累|离谱|真行|可真行|好样的|骗子|曝光|找媒体|12315|维权|😡|😠|🤬|😤|💢|😭|🙄/;
  var HUMAN_RE = /人工(?!智)|真人|投诉|举报|经理|差评/;
  var NEG_HUMAN_RE = /(?:不想|不要|不用|别|不找|不需要|不想要|不打算|不去)[^，。！？,.!?\n]{0,6}(?:人工|真人|投诉|举报|经理|差评)/g;
  var ORDER_REF_RE = /这个订单|这笔订单|该订单|这个单|这笔单|这单|那单|刚才|上一单|上面的|介绍|这个产品|这款|这商品/;

  function isEmotional(text) {
    var t = String(text || "");
    if (RUDE_RE.test(t) || EMOTION_RE.test(t)) return true;
    return /[?？]{3,}|[!！]{2,}/.test(t);
  }

  function isHumanRequest(text) {
    var cleaned = String(text || "").replace(NEG_HUMAN_RE, "");
    return HUMAN_RE.test(cleaned);
  }

  function isGreeting(text) {
    var t = String(text || "").replace(/[\s，。！？,.!?~～]+/g, "").toLowerCase();
    return ["你好", "您好", "在吗", "在么", "在不在", "嗨", "哈喽", "hello", "hi"].indexOf(t) >= 0;
  }

  function findProduct(text, preferredName) {
    var t = String(text || "");
    if (preferredName) {
      for (var i = 0; i < PRODUCTS.length; i++) {
        if (PRODUCTS[i].name === preferredName) return PRODUCTS[i];
      }
    }
    for (var j = 0; j < PRODUCTS.length; j++) {
      var p = PRODUCTS[j];
      if (t.indexOf(p.name) >= 0 || t.toUpperCase().indexOf(p.id) >= 0) return p;
      for (var k = 0; k < p.aliases.length; k++) {
        if (t.toLowerCase().indexOf(p.aliases[k].toLowerCase()) >= 0) return p;
      }
    }
    return null;
  }

  function money(n) {
    return Number(n).toFixed(2);
  }

  function formatOrder(oid, o) {
    var items = o.items.map(function (it) {
      return it[0] + " ×" + it[1] + "（¥" + money(it[2]) + "）";
    }).join("、");
    var lines = [
      "亲，帮您查到啦～订单 " + oid + " 是" + o.customer + "下的单，商品是" + items +
        "，合计 ¥" + money(o.total) + "，" + o.payment + "，目前状态是“" + o.status + "”哦。",
      "收货地址是" + o.address + "。"
    ];
    if (o.after) lines.push("这笔订单售后状态是“" + o.after + "”，我这边看到有退款申请在处理中呢。");
    if (o.logisticsId) lines.push("物流编号：" + o.logisticsId + "，需要我帮您看看物流进度吗？");
    return lines.join("\n");
  }

  function formatShipping(oid, o, s) {
    var nodes = s.nodes.map(function (n) {
      return n[0].replace("T", " ").slice(0, 16) + " " + n[1] + "（" + n[2] + "）";
    }).join(" → ");
    var lines = [
      "亲，订单 " + oid + " 的包裹由" + s.carrier + "承运，运单号 " + s.tracking +
        "，目前状态是“" + s.status + "”，路线是" + s.route + "。",
      "当前节点：" + s.current + "，预计 " + s.eta + " 送达。"
    ];
    if (s.notes) lines.push("备注：" + s.notes + "。");
    lines.push("物流轨迹：" + nodes + "。");
    return lines.join("\n");
  }

  function formatProduct(p) {
    return "亲，" + p.name + "（" + p.id + "）零售价 " + p.price + "，保修 " + p.warranty + " 哦～" + p.text;
  }

  function createOfflineAgent() {
    var state = { orderId: null, lastProduct: null };
    var greetIdx = 0;
    var sootheIdx = -1;

    function pickSoothe() {
      sootheIdx = (sootheIdx + 1 + Math.floor(Math.random() * (SOOTHES.length - 1))) % SOOTHES.length;
      return SOOTHES[sootheIdx];
    }

    function reply(input) {
      var text = String(input || "").trim();
      if (!text) return "";
      var low = text.toLowerCase();

      var orderMatch = text.match(/ORD-\d{8}-\d{3}/i);
      if (orderMatch) state.orderId = orderMatch[0].toUpperCase();
      var oid = state.orderId;

      if (isHumanRequest(text)) {
        if (oid && ORDERS[oid]) {
          return "亲，您的情况我记下来了，关于订单 " + oid + " 这边会尽快帮您反馈跟进，24 小时内会有同事联系您处理哈～";
        }
        return "亲，您的情况我记下来了，这边会尽快帮您反馈跟进，24 小时内会有同事联系您处理哈～";
      }

      if (isGreeting(text)) {
        var g = GREETINGS[greetIdx % GREETINGS.length];
        greetIdx += 1;
        return g;
      }

      if (isEmotional(text)) {
        var s = pickSoothe();
        if (oid && ORDERS[oid]) s += "是不是订单 " + oid + " 的事让您不满意呢？";
        return s;
      }

      // 物流查询
      if (/物流|快递|到哪|运单|什么时候到|到货/.test(text)) {
        if (!oid) return "亲，请把订单号发我一下哦（比如 ORD-20260701-001），我帮您查物流哈～";
        var ord = ORDERS[oid];
        if (!ord) return "亲，我这边没查到订单 " + oid + " 哦，麻烦您再核对一下订单号哈～";
        if (!ord.logisticsId || !SHIPMENTS[ord.logisticsId]) {
          return "亲，订单 " + oid + " 目前是“" + ord.status + "”状态，还没有物流记录呢，可能是还没发货哦～";
        }
        return formatShipping(oid, ord, SHIPMENTS[ord.logisticsId]);
      }

      // 订单查询
      if (orderMatch || /订单|单号|买过|明细|用户叫什么|谁下的单|收货地址|订单状态/.test(text)) {
        if (!oid) return "亲，请把订单号发我一下哦（比如 ORD-20260701-001），我帮您查订单详情哈～";
        if (!ORDERS[oid]) return "亲，我这边没查到订单 " + oid + " 哦，您核对一下订单号哈～";
        if (/用户叫什么|谁下的单|客户|姓名/.test(text)) {
          return "亲，订单 " + oid + " 的下单用户是" + ORDERS[oid].customer + "哦～";
        }
        return formatOrder(oid, ORDERS[oid]);
      }

      // 商品介绍
      var p = findProduct(text);
      if (p) {
        state.lastProduct = p.name;
        if (/保修|维修/.test(text)) {
          return "亲，" + p.name + "的保修期是 " + p.warranty + " 哦～非人为质量问题可以免费维修或换新；屏幕碎裂、进水、人为损坏、私自拆卸这些不在保修范围内哈。";
        }
        return formatProduct(p);
      }
      var asksProductList = /(产品|商品)/.test(text) && /(介绍|有什么|哪些|都有|卖什么|看看|了解)/.test(text);
      var genericIntro = /介绍一下|介绍下|介绍一下你们|有什么产品|哪些产品/.test(text);
      if (asksProductList || genericIntro || /你们的产品/.test(text)) {
        if (state.orderId && ORDERS[state.orderId] && genericIntro && !/(你们|产品|商品)/.test(text)) {
          var items = ORDERS[state.orderId].items;
          var parts = items.map(function (it) {
            var prod = findProduct(it[0]);
            return prod ? (prod.name + "（" + prod.price + "）：" + prod.text) : (it[0] + "：暂无详细介绍");
          });
          return "亲，您这笔订单里一共有 " + items.length + " 款商品哦～\n" + parts.join("\n");
        }
        var names = PRODUCTS.map(function (x) { return x.name + "（" + x.price + "）"; }).join("、");
        return "亲，我们目前有这些商品可以介绍哦：" + names + "。您想了解哪一款呢？告诉我名字，我详细给您说说哈～";
      }

      // 政策类
      if (/退换货|退货|换货|无理由|质量问题|运费谁承担|退货运费/.test(text)) {
        if (/质量问题/.test(text)) {
          return "亲，签收后 15 天内出现非人为质量问题可以申请换货，大家电支持 30 天内质量问题免费换新哦。换货时质量问题由商家承担双向运费，需要您提供订单号和问题照片/视频，我这边帮您跟进哈～";
        }
        if (/运费/.test(text)) {
          return "亲，7 天无理由退货运费由买家承担（有运费险可按规则理赔）；质量问题、发错货或物流损坏由商家承担双向运费哦。";
        }
        return "亲，签收后 7 天内商品完好、未激活、包装配件齐全、不影响二次销售可以申请无理由退货；已激活的智能手表/手机、已拆封的入耳式耳机、定制商品和生鲜等不支持无理由退货哦。";
      }
      if (/保修|维修|故障|坏了/.test(text)) {
        return "亲，保修期限是：智能穿戴（手表/手环）24 个月，数码配件（耳机/数据线/充电宝）6-12 个月，电脑外设 12-24 个月，厨房家电 12 个月，大家电 36 个月，以商品详情页为准哦。保修期内非人为质量问题可免费维修或换新，人为损坏、进水、私自拆卸、电池自然衰减不在保修范围；申请保修可以准备好订单号和故障描述哦～";
      }
      if (/退款|到账|退钱/.test(text)) {
        return "亲，退款到账时间：微信、支付宝、花呗通常 1-3 个工作日；银联云闪付、Apple Pay 通常 3-5 个工作日，具体以支付渠道处理为准哦。退货退款一般 5-15 天左右，如果超时还没到账，可以联系 400-888-6666 帮您加急核实哈～";
      }
      if (/发票|开票/.test(text)) {
        return "亲，支持电子普通发票、纸质普通发票和增值税专用发票哦。订单完成后可申请开票，电子发票申请后 2 小时内发送到邮箱，纸质发票 3 个工作日内寄出且免运费；订单完成 30 天内可以补开电子发票哈～";
      }
      if (/会员|积分|折扣|生日|升级/.test(text)) {
        return "亲，会员分四档：普通会员注册即享；累计消费满 500 元升银卡（9.5 折）；满 2000 元升金卡（9 折 + 顺丰包邮）；满 5000 元升钻石会员（8.8 折 + 顺丰包邮 + 专线客服）。消费 1 元积 1 分，100 积分可抵 1 元，每月 18 日会员日还有双倍积分哦～";
      }
      if (/安装|上门/.test(text)) {
        return "亲，空气炸锅、微波炉等小家电开箱即用，无需预约安装；空调、热水器、洗衣机、智能马桶盖等大家电需要在签收后 48 小时内联系客服预约安装哦。空调挂机、洗衣机、智能马桶盖、电热水器安装免费，燃气热水器 150 元；一线城市预约后 24 小时内上门～";
      }
      if (/支付|花呗|分期|怎么付款/.test(text)) {
        return "亲，目前支持微信支付、支付宝、花呗分期、银联云闪付和 Apple Pay 哦。订单金额满 500 元可以使用花呗 3/6/12 期分期哈～";
      }
      if (/包邮|配送|偏远|几天到|什么时候发货|发货时间|运费/.test(text)) {
        return "亲，订单满 99 元包邮，不满 99 元收 8 元基础运费哦。当日 16:00 前付款的订单当日发货，16:00 后次日发货；一线城市一般 1-2 天送达，二三线 2-3 天，四五线 3-5 天，乡镇 5-7 天，偏远地区 7-15 天左右哈～";
      }
      if (/客服时间|工作时间|电话|热线|上班/.test(text)) {
        return "亲，人工客服每天 8:00-22:00 在线哦（春节除外，另行公告），客服热线是 400-888-6666，也可以发邮件到 support@commercecare.example.com（24 小时内回复）哈～";
      }

      return "亲，这个问题我这边暂时没查到呢～您可以问我订单、物流、保修、退换货、发票、会员权益或者商品介绍哦，我马上帮您看看哈。";
    }

    function reset() {
      state = { orderId: null, lastProduct: null };
    }

    return { reply: reply, reset: reset, _state: state };
  }

  return createOfflineAgent;
});
