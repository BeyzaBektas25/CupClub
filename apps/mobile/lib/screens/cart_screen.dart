import 'package:flutter/material.dart';

import '../models/cart_item.dart';
import '../services/auth_service.dart';
import '../services/api_service.dart';
import '../services/cart_service.dart';
import 'order_tracking_screen.dart';

class CartScreen extends StatefulWidget {
  final CartService cartService;
  final int branchId;

  const CartScreen({
    super.key,
    required this.cartService,
    required this.branchId,
  });

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  static const Color cream = Color(0xFFFCF5E9);
  static const Color brown = Color(0xFF7A4A2F);
  static const Color pink = Color(0xFFECCAB9);

  bool _isSubmitting = false;
  bool _isCheckingCoupon = false;

  final AuthService _authService = AuthService();
  final ApiService _apiService = ApiService();
  final TextEditingController _couponController = TextEditingController();

  bool _couponApplied = false;
  double _discountAmount = 0;
  double? _couponCartTotal;
  String? _couponMessage;

  bool get _isCouponValidForCurrentCart {
    if (!_couponApplied || _couponCartTotal == null) {
      return false;
    }

    return (widget.cartService.totalPrice - _couponCartTotal!).abs() < 0.005;
  }

  double get _finalTotal {
    if (_isCouponValidForCurrentCart) {
      return (widget.cartService.totalPrice - _discountAmount)
          .clamp(0, double.infinity)
          .toDouble();
    }

    return widget.cartService.totalPrice;
  }

  void _onCouponChanged(String value) {
    setState(() {
      _couponMessage = null;

      if (_couponApplied) {
        _couponApplied = false;
        _discountAmount = 0;
        _couponCartTotal = null;
      }
    });
  }

  Future<void> _applyCoupon() async {
    final couponCode = _couponController.text.trim();

    if (couponCode.isEmpty) {
      setState(() {
        _couponMessage = 'Lütfen bir kupon kodu girin.';
        _couponApplied = false;
      });
      return;
    }

    if (_isCheckingCoupon || widget.cartService.items.isEmpty) {
      return;
    }

    setState(() {
      _isCheckingCoupon = true;
      _couponMessage = null;
      _couponApplied = false;
      _discountAmount = 0;
      _couponCartTotal = null;
    });

    try {
      final cartTotal = widget.cartService.totalPrice;

      final result = await _apiService.evaluateCoupon(
        cartTotal: cartTotal,
        couponCode: couponCode,
      );

      final campaign = result['appliedCampaign'];

      if (campaign == null) {
        throw Exception('Bu kupon mevcut sepetiniz için uygulanamıyor.');
      }

      final discount =
          double.tryParse(result['discountAmount']?.toString() ?? '') ?? 0;

      if (!mounted) return;

      setState(() {
        _couponApplied = true;
        _discountAmount = discount;
        _couponCartTotal = cartTotal;
        _couponMessage = 'Kupon başarıyla uygulandı.';
      });
    } catch (e) {
      if (!mounted) return;

      setState(() {
        _couponApplied = false;
        _discountAmount = 0;
        _couponCartTotal = null;
        _couponMessage = e.toString().replaceFirst('Exception: ', '');
      });
    } finally {
      if (mounted) {
        setState(() {
          _isCheckingCoupon = false;
        });
      }
    }
  }

  void _removeCoupon() {
    setState(() {
      _couponApplied = false;
      _discountAmount = 0;
      _couponCartTotal = null;
      _couponMessage = 'Kupon kaldırıldı.';
      _couponController.clear();
    });
  }

  Future<void> _completeOrder() async {
    if (_isSubmitting || widget.cartService.items.isEmpty) return;

    setState(() {
      _isSubmitting = true;
    });

    try {
      final userId = await _authService.getCurrentUserId();

      final orderItems = widget.cartService.items.map((item) {
        return {
          'productId': item.productId,
          'quantity': item.quantity,
          'optionIds': item.selectedOptions.map((option) => option.id).toList(),
        };
      }).toList();

      final order = await _apiService.createOrder(
        userId: userId,
        branchId: widget.branchId,
        items: orderItems,
        couponCode: _isCouponValidForCurrentCart
            ? _couponController.text.trim()
            : null,
      );

      final orderId = int.parse(order['id'].toString());
      final initialStatus = order['status']?.toString() ?? 'Pending';

      widget.cartService.clearCart();

      if (!mounted) return;

      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (context) => OrderTrackingScreen(
            orderId: orderId,
            initialStatus: initialStatus,
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;

      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Sipariş oluşturulamadı: $e')));
    } finally {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
        });
      }
    }
  }

  @override
  void dispose() {
    _couponController.dispose();
    super.dispose();
  }

  Widget _buildCartTab() {
    return ListenableBuilder(
      listenable: widget.cartService,
      builder: (context, child) {
        final items = widget.cartService.items;
        final cartTotal = widget.cartService.totalPrice;
        final couponIsCurrent = _isCouponValidForCurrentCart;

        if (items.isEmpty) {
          return const Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.shopping_basket_outlined, size: 64, color: brown),
                SizedBox(height: 12),
                Text(
                  'Sepetiniz henüz boş.',
                  style: TextStyle(
                    color: brown,
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                SizedBox(height: 6),
                Text(
                  'Menümüzden lezzetli bir şeyler seçebilirsiniz.',
                  style: TextStyle(color: brown),
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          );
        }

        return Column(
          children: [
            Expanded(
              child: ListView.builder(
                padding: const EdgeInsets.all(16),
                itemCount: items.length,
                itemBuilder: (context, index) {
                  final item = items[index];

                  return _CartItemCard(
                    item: item,
                    cartService: widget.cartService,
                  );
                },
              ),
            ),
            SafeArea(
              top: false,
              child: Container(
                color: cream,
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Divider(color: pink),
                    const Text(
                      'Kupon Kodu',
                      style: TextStyle(
                        color: brown,
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _couponController,
                            textCapitalization: TextCapitalization.characters,
                            enabled: !_isCheckingCoupon && !_isSubmitting,
                            decoration: InputDecoration(
                              hintText: 'Kupon kodunuzu girin',
                              filled: true,
                              fillColor: Colors.white,
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: const BorderSide(color: pink),
                              ),
                              enabledBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: const BorderSide(color: pink),
                              ),
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 14,
                              ),
                            ),
                            onChanged: _onCouponChanged,
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: brown,
                            foregroundColor: Colors.white,
                          ),
                          onPressed:
                              _isCheckingCoupon ||
                                  _isSubmitting ||
                                  _couponController.text.trim().isEmpty
                              ? null
                              : _applyCoupon,
                          child: _isCheckingCoupon
                              ? const SizedBox(
                                  width: 18,
                                  height: 18,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.white,
                                  ),
                                )
                              : const Text('Uygula'),
                        ),
                      ],
                    ),
                    if (_couponMessage != null) ...[
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              _couponMessage!,
                              style: TextStyle(
                                color: _couponApplied && couponIsCurrent
                                    ? Colors.green.shade700
                                    : Colors.redAccent,
                                fontSize: 13,
                              ),
                            ),
                          ),
                          if (_couponApplied)
                            TextButton(
                              onPressed: _isSubmitting ? null : _removeCoupon,
                              child: const Text(
                                'Kaldır',
                                style: TextStyle(color: brown),
                              ),
                            ),
                        ],
                      ),
                    ],
                    if (_couponApplied && !couponIsCurrent)
                      const Padding(
                        padding: EdgeInsets.only(top: 6),
                        child: Text(
                          'Sepet tutarı değişti. Kuponu yeniden uygulayın.',
                          style: TextStyle(color: Colors.orange, fontSize: 13),
                        ),
                      ),
                    const SizedBox(height: 12),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('Ara Toplam'),
                        Text('${cartTotal.toStringAsFixed(2)} TL'),
                      ],
                    ),
                    if (couponIsCurrent) ...[
                      const SizedBox(height: 6),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Text(
                            'Kupon İndirimi',
                            style: TextStyle(color: Colors.green),
                          ),
                          Text(
                            '-${_discountAmount.toStringAsFixed(2)} TL',
                            style: const TextStyle(
                              color: Colors.green,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                    ],
                    const Divider(height: 20),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Toplam',
                          style: TextStyle(
                            color: brown,
                            fontWeight: FontWeight.bold,
                            fontSize: 18,
                          ),
                        ),
                        Text(
                          '${_finalTotal.toStringAsFixed(2)} TL',
                          style: const TextStyle(
                            color: brown,
                            fontWeight: FontWeight.bold,
                            fontSize: 18,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: brown,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 15),
                        ),
                        onPressed: _isSubmitting ? null : _completeOrder,
                        child: _isSubmitting
                            ? const SizedBox(
                                height: 20,
                                width: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Text('Siparişi Tamamla'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        backgroundColor: cream,
        appBar: AppBar(
          backgroundColor: cream,
          foregroundColor: brown,
          elevation: 0,
          title: const Text(
            'Sepetim',
            style: TextStyle(color: brown, fontWeight: FontWeight.bold),
          ),
          bottom: const TabBar(
            labelColor: brown,
            unselectedLabelColor: Colors.brown,
            indicatorColor: brown,
            indicatorWeight: 3,
            tabs: [
              Tab(icon: Icon(Icons.shopping_basket_outlined), text: 'Sepetim'),
              Tab(
                icon: Icon(Icons.receipt_long_outlined),
                text: 'Siparişlerim',
              ),
            ],
          ),
        ),
        body: TabBarView(children: [_buildCartTab(), const _MyOrdersTab()]),
      ),
    );
  }
}

class _MyOrdersTab extends StatefulWidget {
  const _MyOrdersTab();

  @override
  State<_MyOrdersTab> createState() => _MyOrdersTabState();
}

class _MyOrdersTabState extends State<_MyOrdersTab> {
  static const Color cream = Color(0xFFFCF5E9);
  static const Color brown = Color(0xFF7A4A2F);
  static const Color pink = Color(0xFFECCAB9);

  final ApiService _apiService = ApiService();

  List<Map<String, dynamic>> _orders = [];
  bool _isLoading = true;
  String? _errorMessage;
  int? _cancellingOrderId;

  static const Set<String> _cancellableStatuses = {
    'Pending',
    'Accepted',
    'Preparing',
    'Ready',
  };

  @override
  void initState() {
    super.initState();
    _loadOrders();
  }

  Future<void> _loadOrders() async {
    if (mounted) {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
      });
    }

    try {
      final orders = await _apiService.getMyOrders();

      if (!mounted) return;

      setState(() {
        _orders = orders;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;

      setState(() {
        _errorMessage = e.toString().replaceFirst('Exception: ', '');
        _isLoading = false;
      });
    }
  }

  String _statusLabel(String status) {
    switch (status) {
      case 'Pending':
        return 'Onay bekliyor';
      case 'Accepted':
        return 'Onaylandı';
      case 'Preparing':
        return 'Hazırlanıyor';
      case 'Ready':
        return 'Hazır';
      case 'Delivered':
        return 'Teslim edildi';
      case 'Cancelled':
        return 'İptal edildi';
      case 'Completed':
        return 'Tamamlandı';
      default:
        return status;
    }
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'Pending':
        return Colors.orange.shade800;
      case 'Accepted':
        return Colors.blue.shade700;
      case 'Preparing':
        return brown;
      case 'Ready':
        return Colors.green.shade700;
      case 'Delivered':
      case 'Completed':
        return Colors.green.shade800;
      case 'Cancelled':
        return Colors.red.shade700;
      default:
        return brown;
    }
  }

  String _formatDate(dynamic value) {
    if (value == null) return '';

    final date = DateTime.tryParse(value.toString());

    if (date == null) return '';

    final localDate = date.toLocal();

    final day = localDate.day.toString().padLeft(2, '0');
    final month = localDate.month.toString().padLeft(2, '0');
    final year = localDate.year.toString();
    final hour = localDate.hour.toString().padLeft(2, '0');
    final minute = localDate.minute.toString().padLeft(2, '0');

    return '$day.$month.$year • $hour:$minute';
  }

  String _orderTotal(Map<String, dynamic> order) {
    final value = order['final_amount'] ?? order['total_amount'] ?? 0;
    final amount = double.tryParse(value.toString()) ?? 0;

    return '${amount.toStringAsFixed(2)} TL';
  }

  List<Map<String, dynamic>> _orderItems(Map<String, dynamic> order) {
    final rawItems = order['items'];

    if (rawItems is! List) return [];

    return rawItems
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .toList();
  }

  String _itemDescription(Map<String, dynamic> item) {
    final product = item['product'];
    String name = 'Ürün';

    if (product is Map) {
      name = product['name']?.toString() ?? name;
    } else if (item['product_name'] != null) {
      name = item['product_name'].toString();
    }

    final quantity = item['quantity'] ?? 1;

    return '$name × $quantity';
  }

  Future<void> _confirmCancel(Map<String, dynamic> order) async {
    final orderId = int.tryParse(order['id'].toString());

    if (orderId == null) return;

    final orderNumber = order['order_number']?.toString() ?? '#$orderId';

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          backgroundColor: cream,
          title: const Text(
            'Siparişi iptal et',
            style: TextStyle(color: brown),
          ),
          content: Text(
            '$orderNumber numaralı siparişi iptal etmek istediğinize emin misiniz?',
          ),
          actions: [
            TextButton(
              onPressed: () {
                Navigator.pop(dialogContext, false);
              },
              child: const Text('Vazgeç', style: TextStyle(color: brown)),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: brown,
                foregroundColor: Colors.white,
              ),
              onPressed: () {
                Navigator.pop(dialogContext, true);
              },
              child: const Text('Siparişi iptal et'),
            ),
          ],
        );
      },
    );

    if (confirmed != true || !mounted) return;

    await _cancelOrder(orderId);
  }

  Future<void> _cancelOrder(int orderId) async {
    setState(() {
      _cancellingOrderId = orderId;
    });

    try {
      await _apiService.cancelOrder(orderId);

      if (!mounted) return;

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Siparişiniz başarıyla iptal edildi.'),
          backgroundColor: Colors.green,
        ),
      );

      await _loadOrders();
    } catch (e) {
      if (!mounted) return;

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Sipariş iptal edilemedi: ${e.toString().replaceFirst('Exception: ', '')}',
          ),
          backgroundColor: Colors.redAccent,
        ),
      );
    } finally {
      if (mounted) {
        setState(() {
          _cancellingOrderId = null;
        });
      }
    }
  }

  Future<void> _openTracking(Map<String, dynamic> order) async {
    final orderId = int.tryParse(order['id'].toString());

    if (orderId == null) return;

    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => OrderTrackingScreen(
          orderId: orderId,
          initialStatus: order['status']?.toString() ?? 'Pending',
        ),
      ),
    );

    if (mounted) {
      _loadOrders();
    }
  }

  Widget _buildOrderCard(Map<String, dynamic> order) {
    final orderId = int.tryParse(order['id'].toString()) ?? 0;
    final status = order['status']?.toString() ?? '';
    final orderNumber = order['order_number']?.toString() ?? '#$orderId';
    final branchId = order['branch_id']?.toString() ?? '-';
    final date = _formatDate(order['created_at']);
    final items = _orderItems(order);

    final canCancel = _cancellableStatuses.contains(status);
    final isCancelling = _cancellingOrderId == orderId;
    final canTrack = status != 'Cancelled' && status != 'Delivered';
    return Card(
      color: Colors.white,
      elevation: 1,
      margin: const EdgeInsets.only(bottom: 14),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: pink, width: 0.7),
      ),
      child: Padding(
        padding: const EdgeInsets.all(15),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    orderNumber,
                    style: const TextStyle(
                      color: brown,
                      fontWeight: FontWeight.bold,
                      fontSize: 16,
                    ),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: _statusColor(status).withValues(alpha: 0.10),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    _statusLabel(status),
                    style: TextStyle(
                      color: _statusColor(status),
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (date.isNotEmpty)
              Row(
                children: [
                  const Icon(
                    Icons.calendar_today_outlined,
                    size: 14,
                    color: brown,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    date,
                    style: const TextStyle(color: brown, fontSize: 12),
                  ),
                ],
              ),
            const SizedBox(height: 6),
            Row(
              children: [
                const Icon(Icons.store_outlined, size: 15, color: brown),
                const SizedBox(width: 6),
                Text(
                  'Şube $branchId',
                  style: const TextStyle(color: brown, fontSize: 13),
                ),
              ],
            ),
            if (items.isNotEmpty) ...[
              const Divider(height: 22, color: pink),
              ...items.map(
                (item) => Padding(
                  padding: const EdgeInsets.only(bottom: 5),
                  child: Row(
                    children: [
                      const Icon(Icons.coffee_outlined, size: 16, color: brown),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          _itemDescription(item),
                          style: const TextStyle(color: brown, fontSize: 13),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
            const Divider(height: 22, color: pink),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Sipariş tutarı',
                  style: TextStyle(color: brown, fontWeight: FontWeight.w600),
                ),
                Text(
                  _orderTotal(order),
                  style: const TextStyle(
                    color: brown,
                    fontSize: 17,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
            if (canTrack || canCancel) ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  if (canTrack)
                    Expanded(
                      child: OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: brown,
                          side: const BorderSide(color: brown),
                        ),
                        onPressed: () => _openTracking(order),
                        icon: const Icon(Icons.location_searching, size: 17),
                        label: const Text('Siparişi takip et'),
                      ),
                    ),
                  if (canTrack && canCancel) const SizedBox(width: 8),
                  if (canCancel)
                    Expanded(
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: brown,
                          foregroundColor: Colors.white,
                        ),
                        onPressed: isCancelling
                            ? null
                            : () => _confirmCancel(order),
                        icon: isCancelling
                            ? const SizedBox(
                                width: 15,
                                height: 15,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Icon(Icons.cancel_outlined, size: 17),
                        label: const Text('İptal et'),
                      ),
                    ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator(color: brown));
    }

    if (_errorMessage != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, color: brown, size: 48),
              const SizedBox(height: 12),
              Text(
                _errorMessage!,
                textAlign: TextAlign.center,
                style: const TextStyle(color: brown),
              ),
              const SizedBox(height: 14),
              ElevatedButton.icon(
                onPressed: _loadOrders,
                style: ElevatedButton.styleFrom(
                  backgroundColor: brown,
                  foregroundColor: Colors.white,
                ),
                icon: const Icon(Icons.refresh),
                label: const Text('Tekrar dene'),
              ),
            ],
          ),
        ),
      );
    }

    if (_orders.isEmpty) {
      return RefreshIndicator(
        color: brown,
        onRefresh: _loadOrders,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          children: const [
            SizedBox(height: 130),
            Icon(Icons.receipt_long_outlined, color: brown, size: 60),
            SizedBox(height: 14),
            Center(
              child: Text(
                'Henüz siparişiniz bulunmuyor.',
                style: TextStyle(
                  color: brown,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            SizedBox(height: 8),
            Center(
              child: Text(
                'Verdiğiniz siparişler burada görünecek.',
                style: TextStyle(color: brown),
              ),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      color: brown,
      onRefresh: _loadOrders,
      child: ListView.builder(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        itemCount: _orders.length,
        itemBuilder: (context, index) {
          return _buildOrderCard(_orders[index]);
        },
      ),
    );
  }
}

class _CartItemCard extends StatelessWidget {
  final CartItem item;
  final CartService cartService;

  const _CartItemCard({required this.item, required this.cartService});

  @override
  Widget build(BuildContext context) {
    const brown = Color(0xFF7A4A2F);
    const pink = Color(0xFFECCAB9);

    return Card(
      color: Colors.white,
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: pink, width: 0.7),
      ),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    item.productName,
                    style: const TextStyle(
                      color: brown,
                      fontWeight: FontWeight.bold,
                      fontSize: 16,
                    ),
                  ),
                ),
                IconButton(
                  onPressed: () => cartService.removeCartItem(item),
                  color: brown,
                  icon: const Icon(Icons.delete_outline),
                ),
              ],
            ),
            if (item.selectedOptions.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(
                  item.optionsDescription,
                  style: Theme.of(context).textTheme.bodySmall
                      ?.copyWith(color: brown),
                ),
              ),
            Row(
              children: [
                IconButton(
                  onPressed: () => cartService.decreaseCartItem(item),
                  color: brown,
                  icon: const Icon(Icons.remove_circle_outline),
                ),
                Text(
                  '${item.quantity}',
                  style: const TextStyle(
                    color: brown,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                IconButton(
                  onPressed: () => cartService.increaseCartItem(item),
                  color: brown,
                  icon: const Icon(Icons.add_circle_outline),
                ),
                const Spacer(),
                Text(
                  '${item.subtotal.toStringAsFixed(2)} TL',
                  style: const TextStyle(
                    color: brown,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
