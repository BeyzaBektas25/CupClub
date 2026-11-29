import 'branch_product.dart';
import 'product_option.dart';

class CartItem {
  final BranchProduct branchProduct;
  final List<ProductOption> selectedOptions;
  final bool isReward;
  final int pointsCost;

  int quantity;

  CartItem({
    required this.branchProduct,
    this.selectedOptions = const [],
    this.quantity = 1,
    this.isReward = false,
    this.pointsCost = 0,
  });

  String get productName => branchProduct.product.name;

  /// Ödül ürünlerinin TL fiyatı sıfırdır.
  /// Normal ürünlerde şube fiyatı ve seçenek fiyatları hesaplanır.
  double get unitPrice {
    if (isReward) return 0;

    final optionsPrice = selectedOptions.fold<double>(
      0,
      (total, option) => total + option.additionalPrice,
    );

    return branchProduct.price + optionsPrice;
  }

  /// Sepetin TL toplamına yalnızca normal ürünler dahil edilir.
  double get subtotal => unitPrice * quantity;

  /// Ödül ürünlerinin toplam puan bedeli.
  int get pointsSubtotal => isReward ? pointsCost * quantity : 0;

  int get productId => branchProduct.productId;

  String get optionsDescription {
    return selectedOptions.map((option) => option.name).join(', ');
  }

  bool hasSameOptions(
    List<ProductOption> options, {
    bool isReward = false,
    int pointsCost = 0,
  }) {
    if (this.isReward != isReward) return false;

    if (this.isReward && this.pointsCost != pointsCost) {
      return false;
    }

    if (selectedOptions.length != options.length) return false;

    final currentIds = selectedOptions.map((option) => option.id).toSet();
    final newIds = options.map((option) => option.id).toSet();

    return currentIds.length == newIds.length && currentIds.containsAll(newIds);
  }
}
