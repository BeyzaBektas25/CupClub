import 'package:flutter/foundation.dart';

import '../models/branch_product.dart';
import '../models/cart_item.dart';
import '../models/product_option.dart';
import 'api_service.dart';

enum CartAddResult {
  added,
  outOfStock,
  differentBranch,
  insufficientPoints,
  serverError,
}

class CartService extends ChangeNotifier {
  final List<CartItem> _items = [];
  final ApiService _apiService = ApiService();

  int? _branchId;
  int? _currentPoints;

  // Backend CartItems kayıtlarının ID'leri.
  final Map<CartItem, int> _serverItemIds = {};

  bool _isUpdatingReward = false;

  List<CartItem> get items => List.unmodifiable(_items);

  int? get branchId => _branchId;

  int? get currentPoints => _currentPoints;

  int get totalQuantity {
    return _items.fold(0, (total, item) => total + item.quantity);
  }

  double get totalPrice {
    return _items.fold(0, (total, item) => total + item.subtotal);
  }

  int get totalPoints {
    return _items.fold(0, (total, item) => total + item.pointsSubtotal);
  }

  bool get hasRewardItems => _items.any((item) => item.isReward);

  void setCurrentPoints(int points, {bool notify = true}) {
    _currentPoints = points;

    if (notify) notifyListeners();
  }

  int? _readInt(dynamic value) {
    if (value == null) return null;
    if (value is int) return value;
    return int.tryParse(value.toString());
  }

  Map<String, dynamic> _unwrapMap(Map<String, dynamic> data) {
    final nested = data['data'];

    if (nested is Map) {
      return Map<String, dynamic>.from(nested);
    }

    return data;
  }

  void _updatePointsFromCart(Map<String, dynamic> response) {
    final data = _unwrapMap(response);

    final loyalty = data['loyalty'];
    if (loyalty is Map) {
      final points = _readInt(
        loyalty['totalPoints'] ??
            loyalty['total_points'] ??
            loyalty['total_points_balance'],
      );

      if (points != null) _currentPoints = points;
    }

    final account = data['account'];
    if (account is Map) {
      final points = _readInt(
        account['total_points'] ?? account['totalPoints'],
      );

      if (points != null) _currentPoints = points;
    }

    final directPoints = _readInt(data['totalPoints'] ?? data['total_points']);

    if (directPoints != null) _currentPoints = directPoints;
  }

  int? _findServerItemId({
    required int productId,
    required bool isReward,
    required Map<String, dynamic> cartResponse,
  }) {
    final data = _unwrapMap(cartResponse);
    final rawItems = data['items'];

    if (rawItems is! List) return null;

    for (final rawItem in rawItems) {
      if (rawItem is! Map) continue;

      final item = Map<String, dynamic>.from(rawItem);
      final itemProduct = item['product'];
      final itemProductId = _readInt(
        item['product_id'] ??
            item['productId'] ??
            (itemProduct is Map ? itemProduct['id'] : null),
      );

      final itemIsReward =
          item['is_reward'] == true || item['isReward'] == true;

      if (itemProductId == productId && itemIsReward == isReward) {
        return _readInt(item['id']);
      }
    }

    return null;
  }

  Future<void> _refreshBackendCart() async {
    final response = await _apiService.getCart();
    final data = _unwrapMap(response);

    _updatePointsFromCart(response);

    final rawItems = data['items'];

    if (rawItems is List) {
      for (final localItem in _items.where((item) => item.isReward)) {
        final serverId = _findServerItemId(
          productId: localItem.productId,
          isReward: true,
          cartResponse: response,
        );

        if (serverId != null) {
          _serverItemIds[localItem] = serverId;
        }
      }
    }

    notifyListeners();
  }

  void setBranch(int newBranchId) {
    if (_branchId != newBranchId) {
      _items.clear();
      _serverItemIds.clear();
      _branchId = newBranchId;
      notifyListeners();
    }
  }

  CartAddResult addItem(
    BranchProduct product, {
    List<ProductOption> selectedOptions = const [],
    int quantity = 1,
  }) {
    if (!product.isInStock || quantity < 1) {
      return CartAddResult.outOfStock;
    }

    if (_branchId != null && _branchId != product.branchId) {
      return CartAddResult.differentBranch;
    }

    _branchId ??= product.branchId;

    final existingIndex = _items.indexWhere(
      (item) =>
          item.productId == product.productId &&
          item.hasSameOptions(selectedOptions, isReward: false),
    );

    if (existingIndex != -1) {
      _items[existingIndex].quantity += quantity;
    } else {
      _items.add(
        CartItem(
          branchProduct: product,
          selectedOptions: List.unmodifiable(selectedOptions),
          quantity: quantity,
        ),
      );
    }

    notifyListeners();
    return CartAddResult.added;
  }

  Future<CartAddResult> addRewardItem(
    BranchProduct product, {
    required int pointsCost,
    int quantity = 1,
  }) async {
    if (!product.isInStock || quantity < 1 || pointsCost < 1) {
      return CartAddResult.outOfStock;
    }

    if (_branchId != null && _branchId != product.branchId) {
      return CartAddResult.differentBranch;
    }

    if (_isUpdatingReward) return CartAddResult.serverError;

    if (_currentPoints != null && _currentPoints! < pointsCost * quantity) {
      return CartAddResult.insufficientPoints;
    }

    _isUpdatingReward = true;

    try {
      _branchId ??= product.branchId;

      await _apiService.addCartItem(
        branchId: product.branchId,
        productId: product.productId,
        quantity: quantity,
        isReward: true,
      );

      final existingIndex = _items.indexWhere(
        (item) =>
            item.productId == product.productId &&
            item.hasSameOptions(
              const [],
              isReward: true,
              pointsCost: pointsCost,
            ),
      );

      if (existingIndex != -1) {
        _items[existingIndex].quantity += quantity;
      } else {
        _items.add(
          CartItem(
            branchProduct: product,
            selectedOptions: const [],
            quantity: quantity,
            isReward: true,
            pointsCost: pointsCost,
          ),
        );
      }

      await _refreshBackendCart();
      return CartAddResult.added;
    } catch (e) {
      final message = e.toString().toLowerCase();

      if (message.contains('puan') ||
          message.contains('point') ||
          message.contains('yetersiz')) {
        try {
          await _refreshBackendCart();
        } catch (_) {}

        return CartAddResult.insufficientPoints;
      }

      debugPrint('Ödül sepete eklenemedi: $e');
      return CartAddResult.serverError;
    } finally {
      _isUpdatingReward = false;
    }
  }

  void increaseCartItem(CartItem cartItem) {
    final index = _items.indexOf(cartItem);
    if (index == -1 || !_items[index].branchProduct.isInStock) return;

    if (cartItem.isReward) {
      _changeRewardQuantity(cartItem, cartItem.quantity + 1);
      return;
    }

    _items[index].quantity++;
    notifyListeners();
  }

  void decreaseCartItem(CartItem cartItem) {
    final index = _items.indexOf(cartItem);
    if (index == -1) return;

    if (cartItem.isReward) {
      _changeRewardQuantity(cartItem, cartItem.quantity - 1);
      return;
    }

    if (_items[index].quantity > 1) {
      _items[index].quantity--;
    } else {
      _items.removeAt(index);
    }

    notifyListeners();
  }

  Future<void> _changeRewardQuantity(CartItem cartItem, int newQuantity) async {
    if (_isUpdatingReward) return;

    final serverId = _serverItemIds[cartItem];

    if (serverId == null) {
      await _refreshBackendCart();
      return;
    }

    _isUpdatingReward = true;

    try {
      if (newQuantity <= 0) {
        await _apiService.removeCartItem(serverId);
        _items.remove(cartItem);
        _serverItemIds.remove(cartItem);
      } else {
        await _apiService.updateCartItem(
          itemId: serverId,
          quantity: newQuantity,
        );

        cartItem.quantity = newQuantity;
      }

      await _refreshBackendCart();
    } catch (e) {
      debugPrint('Ödül miktarı güncellenemedi: $e');
      await _refreshBackendCart();
    } finally {
      _isUpdatingReward = false;
      notifyListeners();
    }
  }

  void removeCartItem(CartItem cartItem) {
    if (cartItem.isReward) {
      _removeRewardItem(cartItem);
      return;
    }

    _items.remove(cartItem);
    notifyListeners();
  }

  Future<void> _removeRewardItem(CartItem cartItem) async {
    if (_isUpdatingReward) return;

    final serverId = _serverItemIds[cartItem];

    if (serverId == null) {
      await _refreshBackendCart();
      return;
    }

    _isUpdatingReward = true;

    try {
      await _apiService.removeCartItem(serverId);
      _items.remove(cartItem);
      _serverItemIds.remove(cartItem);
      await _refreshBackendCart();
    } catch (e) {
      debugPrint('Ödül sepetten silinemedi: $e');
      await _refreshBackendCart();
    } finally {
      _isUpdatingReward = false;
      notifyListeners();
    }
  }

  void increaseQuantity(int productId) {
    final index = _items.indexWhere((item) => item.productId == productId);
    if (index == -1) return;

    increaseCartItem(_items[index]);
  }

  void decreaseQuantity(int productId) {
    final index = _items.indexWhere((item) => item.productId == productId);
    if (index == -1) return;

    decreaseCartItem(_items[index]);
  }

  void removeItem(int productId) {
    final matchingItems = _items
        .where((item) => item.productId == productId)
        .toList();

    for (final item in matchingItems) {
      removeCartItem(item);
    }
  }

  Future<void> refreshCart() async {
    try {
      await _refreshBackendCart();
    } catch (e) {
      debugPrint('Backend sepeti yenilenemedi: $e');
    }
  }

  void clearCart() {
    _items.clear();
    _serverItemIds.clear();
    notifyListeners();

    // Sipariş oluşturulduktan sonra tüketilmiş rezervasyonlar
    // backend tarafından siparişe aktarılmış olur.
    _apiService
        .clearBackendCart()
        .then((response) {
          _updatePointsFromCart(response);
          notifyListeners();
        })
        .catchError((error) {
          debugPrint('Backend sepeti temizlenemedi: $error');
        });
  }
}
