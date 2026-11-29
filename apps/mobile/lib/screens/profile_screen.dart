import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import '../services/api_service.dart';
import '../services/auth_service.dart';

class ProfileScreen extends StatelessWidget {
  final String userName;
  final VoidCallback onOpenLoyalty;
  final VoidCallback onOpenFavorites;
  final VoidCallback onLogout;

  const ProfileScreen({
    super.key,
    required this.userName,
    required this.onOpenLoyalty,
    required this.onOpenFavorites,
    required this.onLogout,
  });

  static const Color backgroundColor = Color(0xFFFCF5E9);
  static const Color pinkColor = Color(0xFFECCAB9);
  static const Color brownColor = Color(0xFF5B3828);
  static const Color whiteColor = Colors.white;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: backgroundColor,
      appBar: AppBar(
        backgroundColor: backgroundColor,
        foregroundColor: brownColor,
        elevation: 0,
        centerTitle: true,
        title: const Text(
          'Profilim',
          style: TextStyle(color: brownColor, fontWeight: FontWeight.bold),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
        children: [
          const SizedBox(height: 5),
          Center(
            child: Column(
              children: [
                Container(
                  width: 106,
                  height: 106,
                  decoration: const BoxDecoration(
                    color: pinkColor,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.person_rounded,
                    size: 65,
                    color: brownColor,
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  userName.isNotEmpty ? userName : 'CupClub üyesi',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: brownColor,
                    fontSize: 21,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 25),

          // Sadakat Kulübüm
          _ProfileActionCard(
            child: _ProfileTile(
              icon: Icons.card_giftcard_rounded,
              title: 'Sadakat Kulübüm',
              subtitle: 'Puanlarını, damgalarını ve ödüllerini görüntüle',
              onTap: onOpenLoyalty,
            ),
          ),

          const SizedBox(height: 22),
          const _ProfileSectionTitle(title: 'Hesabım'),
          const SizedBox(height: 10),

          _ProfileActionCard(
            children: [
              _ProfileTile(
                icon: Icons.person_outline_rounded,
                title: 'Kullanıcı Bilgilerim',
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const UserInformationScreen(),
                    ),
                  );
                },
              ),
              const _ProfileDivider(),
              _ProfileTile(
                icon: Icons.receipt_long_outlined,
                title: 'Sipariş Geçmişim',
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const OrderHistoryScreen(),
                    ),
                  );
                },
              ),
              const _ProfileDivider(),
              _ProfileTile(
                icon: Icons.favorite_border_rounded,
                title: 'Favorilerim',
                onTap: onOpenFavorites,
              ),
            ],
          ),

          const SizedBox(height: 22),
          const _ProfileSectionTitle(title: 'Destek ve Bilgi'),
          const SizedBox(height: 10),

          _ProfileActionCard(
            children: [
              _ProfileTile(
                icon: Icons.help_outline_rounded,
                title: 'Yardım ve Destek',
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const HelpSupportScreen(),
                    ),
                  );
                },
              ),
              const _ProfileDivider(),
              _ProfileTile(
                icon: Icons.info_outline_rounded,
                title: 'Uygulama Hakkında',
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const AboutCupClubScreen(),
                    ),
                  );
                },
              ),
            ],
          ),

          const SizedBox(height: 22),

          // Oturumu kapat
          _ProfileActionCard(
            child: _ProfileTile(
              icon: Icons.logout_rounded,
              title: 'Oturumu Kapat',
              titleColor: Colors.red.shade700,
              iconColor: Colors.red.shade700,
              onTap: onLogout,
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileSectionTitle extends StatelessWidget {
  final String title;

  const _ProfileSectionTitle({required this.title});

  @override
  Widget build(BuildContext context) {
    return Text(
      title,
      style: const TextStyle(
        color: ProfileScreen.brownColor,
        fontSize: 18,
        fontWeight: FontWeight.bold,
      ),
    );
  }
}

class _ProfileActionCard extends StatelessWidget {
  final Widget? child;
  final List<Widget>? children;

  const _ProfileActionCard({this.child, this.children});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: ProfileScreen.whiteColor,
        borderRadius: BorderRadius.circular(18),
      ),
      child:
          child ??
          Column(mainAxisSize: MainAxisSize.min, children: children ?? []),
    );
  }
}

class _ProfileTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback onTap;
  final Color? titleColor;
  final Color? iconColor;

  const _ProfileTile({
    required this.icon,
    required this.title,
    required this.onTap,
    this.subtitle,
    this.titleColor,
    this.iconColor,
  });

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 17, vertical: 4),
      leading: Icon(
        icon,
        color: iconColor ?? ProfileScreen.brownColor,
        size: 24,
      ),
      title: Text(
        title,
        style: TextStyle(
          color: titleColor ?? ProfileScreen.brownColor,
          fontWeight: FontWeight.w600,
          fontSize: 14,
        ),
      ),
      subtitle: subtitle == null
          ? null
          : Text(
              subtitle!,
              style: const TextStyle(
                color: ProfileScreen.brownColor,
                fontSize: 11,
              ),
            ),
      trailing: const Icon(
        Icons.arrow_forward_ios_rounded,
        size: 16,
        color: ProfileScreen.brownColor,
      ),
      onTap: onTap,
    );
  }
}

class _ProfileDivider extends StatelessWidget {
  const _ProfileDivider();

  @override
  Widget build(BuildContext context) {
    return const Divider(
      height: 1,
      thickness: 0.7,
      indent: 17,
      endIndent: 17,
      color: Color(0xFFECE2D8),
    );
  }
}

// KULLANICI BİLGİLERİM

class UserInformationScreen extends StatefulWidget {
  const UserInformationScreen({super.key});

  @override
  State<UserInformationScreen> createState() => _UserInformationScreenState();
}

class _UserInformationScreenState extends State<UserInformationScreen> {
  final AuthService _authService = AuthService();

  late Future<Map<String, dynamic>> _userFuture;

  @override
  void initState() {
    super.initState();
    _userFuture = _loadUser();
  }

  Future<Map<String, dynamic>> _loadUser() async {
    final token = await _authService.getToken();

    if (token == null || token.isEmpty) {
      throw Exception('Oturum bulunamadı. Lütfen tekrar giriş yapın.');
    }

    final response = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/api/auth/me'),
      headers: {'Authorization': 'Bearer $token'},
    );

    if (response.statusCode != 200) {
      throw Exception('Kullanıcı bilgileri alınamadı.');
    }

    final decoded = jsonDecode(response.body);

    if (decoded is! Map) {
      throw Exception('Kullanıcı bilgileri beklenen formatta değil.');
    }

    final userData = decoded['user'] ?? decoded['data'] ?? decoded;

    if (userData is! Map) {
      throw Exception('Kullanıcı bilgileri bulunamadı.');
    }

    return Map<String, dynamic>.from(userData);
  }

  String _value(Map<String, dynamic> user, List<String> keys) {
    for (final key in keys) {
      final value = user[key];

      if (value != null && value.toString().trim().isNotEmpty) {
        return value.toString();
      }
    }

    return 'Belirtilmemiş';
  }

  String _formatBirthDate(String value) {
    if (value == 'Belirtilmemiş') return value;

    final date = DateTime.tryParse(value);
    if (date == null) return value;

    return '${date.day.toString().padLeft(2, '0')}.'
        '${date.month.toString().padLeft(2, '0')}.'
        '${date.year}';
  }

  @override
  Widget build(BuildContext context) {
    return _ProfileSubPage(
      title: 'Kullanıcı Bilgilerim',
      child: FutureBuilder<Map<String, dynamic>>(
        future: _userFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(
              child: CircularProgressIndicator(color: ProfileScreen.brownColor),
            );
          }

          if (snapshot.hasError) {
            return _ProfileErrorState(
              message: snapshot.error.toString(),
              onRetry: () {
                setState(() {
                  _userFuture = _loadUser();
                });
              },
            );
          }

          final user = snapshot.data ?? {};

          final firstName = _value(user, ['first_name', 'firstName']);

          final lastName = _value(user, ['last_name', 'lastName']);

          final email = _value(user, ['email']);

          final birthDate = _formatBirthDate(
            _value(user, ['date_of_birth', 'dateOfBirth']),
          );

          return ListView(
            padding: const EdgeInsets.all(20),
            children: [
              const SizedBox(height: 8),
              const Center(
                child: CircleAvatar(
                  radius: 43,
                  backgroundColor: ProfileScreen.pinkColor,
                  child: Icon(
                    Icons.person_rounded,
                    size: 48,
                    color: ProfileScreen.brownColor,
                  ),
                ),
              ),
              const SizedBox(height: 22),
              _InformationCard(
                label: 'Ad',
                value: firstName,
                icon: Icons.person_outline_rounded,
              ),
              _InformationCard(
                label: 'Soyad',
                value: lastName,
                icon: Icons.person_outline_rounded,
              ),
              _InformationCard(
                label: 'E-posta',
                value: email,
                icon: Icons.email_outlined,
              ),
              _InformationCard(
                label: 'Doğum Tarihi',
                value: birthDate,
                icon: Icons.cake_outlined,
              ),
            ],
          );
        },
      ),
    );
  }
}

// SİPARİŞ GEÇMİŞİM

class OrderHistoryScreen extends StatefulWidget {
  const OrderHistoryScreen({super.key});

  @override
  State<OrderHistoryScreen> createState() => _OrderHistoryScreenState();
}

class _OrderHistoryScreenState extends State<OrderHistoryScreen> {
  final ApiService _apiService = ApiService();

  late Future<List<Map<String, dynamic>>> _ordersFuture;

  @override
  void initState() {
    super.initState();
    _ordersFuture = _apiService.getMyOrders();
  }

  String _firstValue(
    Map<String, dynamic> data,
    List<String> keys, {
    String fallback = '',
  }) {
    for (final key in keys) {
      final value = data[key];

      if (value != null && value.toString().trim().isNotEmpty) {
        return value.toString();
      }
    }

    return fallback;
  }

  String _formatDate(String value) {
    final date = DateTime.tryParse(value);
    if (date == null) return value.isEmpty ? 'Tarih bilgisi yok' : value;

    final localDate = date.toLocal();

    return '${localDate.day.toString().padLeft(2, '0')}.'
        '${localDate.month.toString().padLeft(2, '0')}.'
        '${localDate.year}  '
        '${localDate.hour.toString().padLeft(2, '0')}:'
        '${localDate.minute.toString().padLeft(2, '0')}';
  }

  String _statusText(String status) {
    switch (status.toLowerCase()) {
      case 'pending':
        return 'Onay bekliyor';
      case 'accepted':
        return 'Onaylandı';
      case 'preparing':
        return 'Hazırlanıyor';
      case 'ready':
        return 'Hazır';
      case 'delivered':
        return 'Teslim edildi';
      case 'cancelled':
        return 'İptal edildi';
      default:
        return status.isEmpty ? 'Durum bilgisi yok' : status;
    }
  }

  Color _statusColor(String status) {
    switch (status.toLowerCase()) {
      case 'delivered':
        return Colors.green.shade700;
      case 'cancelled':
        return Colors.red.shade700;
      case 'ready':
        return Colors.teal.shade700;
      default:
        return ProfileScreen.brownColor;
    }
  }

  @override
  Widget build(BuildContext context) {
    return _ProfileSubPage(
      title: 'Sipariş Geçmişim',
      child: FutureBuilder<List<Map<String, dynamic>>>(
        future: _ordersFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(
              child: CircularProgressIndicator(color: ProfileScreen.brownColor),
            );
          }

          if (snapshot.hasError) {
            return _ProfileErrorState(
              message: snapshot.error.toString(),
              onRetry: () {
                setState(() {
                  _ordersFuture = _apiService.getMyOrders();
                });
              },
            );
          }

          final orders = snapshot.data ?? [];

          if (orders.isEmpty) {
            return const _ProfileEmptyState(
              icon: Icons.receipt_long_outlined,
              title: 'Henüz siparişin yok',
              description: 'Verdiğin siparişler burada görüntülenecek.',
            );
          }

          return ListView.separated(
            padding: const EdgeInsets.all(18),
            itemCount: orders.length,
            separatorBuilder: (_, _) => const SizedBox(height: 12),
            itemBuilder: (context, index) {
              final order = orders[index];

              final orderId = _firstValue(order, [
                'id',
                'order_id',
                'orderId',
              ], fallback: '-');

              final date = _formatDate(
                _firstValue(order, [
                  'created_at',
                  'createdAt',
                  'order_date',
                  'orderDate',
                ]),
              );

              final status = _firstValue(order, [
                'status',
                'order_status',
                'orderStatus',
              ]);

              final total = _firstValue(order, [
                'total_amount',
                'totalAmount',
                'total',
                'final_amount',
              ], fallback: '-');

              final branchData = order['branch'];
              String branchName = '';

              if (branchData is Map) {
                branchName = (branchData['name'] ?? '').toString();
              }

              branchName = branchName.isNotEmpty
                  ? branchName
                  : _firstValue(order, [
                      'branch_name',
                      'branchName',
                    ], fallback: 'Şube bilgisi yok');

              final items = order['items'];
              final itemCount = items is List ? items.length : null;

              return Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(17),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(
                          Icons.receipt_long_rounded,
                          color: ProfileScreen.brownColor,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Sipariş #$orderId',
                            style: const TextStyle(
                              color: ProfileScreen.brownColor,
                              fontWeight: FontWeight.bold,
                              fontSize: 15,
                            ),
                          ),
                        ),
                        Text(
                          _statusText(status),
                          style: TextStyle(
                            color: _statusColor(status),
                            fontWeight: FontWeight.w600,
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Text(
                      date,
                      style: const TextStyle(
                        color: ProfileScreen.brownColor,
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      branchName,
                      style: const TextStyle(
                        color: ProfileScreen.brownColor,
                        fontSize: 12,
                      ),
                    ),
                    if (itemCount != null) ...[
                      const SizedBox(height: 5),
                      Text(
                        '$itemCount ürün',
                        style: const TextStyle(
                          color: ProfileScreen.brownColor,
                          fontSize: 12,
                        ),
                      ),
                    ],
                    const SizedBox(height: 12),
                    const Divider(color: Color(0xFFECE2D8)),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Toplam',
                          style: TextStyle(
                            color: ProfileScreen.brownColor,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        Text(
                          total == '-' ? total : '$total TL',
                          style: const TextStyle(
                            color: ProfileScreen.brownColor,
                            fontWeight: FontWeight.bold,
                            fontSize: 15,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              );
            },
          );
        },
      ),
    );
  }
}

// YARDIM VE DESTEK

class HelpSupportScreen extends StatelessWidget {
  const HelpSupportScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return _ProfileSubPage(
      title: 'Yardım ve Destek',
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: const [
          _HelpCard(
            icon: Icons.shopping_bag_outlined,
            title: 'Nasıl sipariş verebilirim?',
            description:
                'Önce şubeni seç. Menüden ürünlerini ve ürün seçeneklerini '
                'belirleyerek sepetine ekle. Sepetinden siparişini '
                'tamamlayabilirsin.',
          ),
          _HelpCard(
            icon: Icons.location_on_outlined,
            title: 'Şubemi nasıl değiştirebilirim?',
            description:
                'Ana sayfada bulunan seçili şube kartına dokunarak '
                'başka bir şube seçebilirsin.',
          ),
          _HelpCard(
            icon: Icons.receipt_long_outlined,
            title: 'Siparişimi nereden takip edebilirim?',
            description:
                'Sipariş oluşturduktan sonra sipariş takip ekranından '
                'siparişinin güncel durumunu görüntüleyebilirsin.',
          ),
          _HelpCard(
            icon: Icons.card_giftcard_outlined,
            title: 'Sadakat puanlarımı nereden görebilirim?',
            description:
                'Profilim sayfasındaki Sadakat Kulübüm bölümünden '
                'puanlarını, damgalarını ve ödüllerini inceleyebilirsin.',
          ),
        ],
      ),
    );
  }
}

class _HelpCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String description;

  const _HelpCard({
    required this.icon,
    required this.title,
    required this.description,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 13),
      padding: const EdgeInsets.all(17),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(17),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: ProfileScreen.brownColor, size: 25),
          const SizedBox(width: 13),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    color: ProfileScreen.brownColor,
                    fontWeight: FontWeight.bold,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 7),
                Text(
                  description,
                  style: const TextStyle(
                    color: ProfileScreen.brownColor,
                    fontSize: 12,
                    height: 1.5,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// UYGULAMA HAKKINDA

class AboutCupClubScreen extends StatelessWidget {
  const AboutCupClubScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return _ProfileSubPage(
      title: 'Uygulama Hakkında',
      child: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 22),
          const Center(
            child: CircleAvatar(
              radius: 55,
              backgroundColor: ProfileScreen.pinkColor,
              child: Icon(
                Icons.local_cafe_rounded,
                color: ProfileScreen.brownColor,
                size: 62,
              ),
            ),
          ),
          const SizedBox(height: 20),
          const Center(
            child: Text(
              'CupClub',
              style: TextStyle(
                color: ProfileScreen.brownColor,
                fontWeight: FontWeight.bold,
                fontSize: 27,
              ),
            ),
          ),
          const SizedBox(height: 6),
          const Center(
            child: Text(
              'Kahvenin en tatlı hali.',
              style: TextStyle(color: ProfileScreen.brownColor, fontSize: 14),
            ),
          ),
          const SizedBox(height: 28),
          Container(
            padding: const EdgeInsets.all(19),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
            ),
            child: const Text(
              'CupClub; kahve, çay, soğuk içecek ve tatlılarını '
              'seçtiğin şubeden kolayca sipariş verebilmen için '
              'tasarlanmış bir mobil uygulamadır. '
              'Kampanyaları keşfedebilir, siparişlerini takip edebilir '
              've Sadakat Kulübü ile ödüllerini görüntüleyebilirsin.',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: ProfileScreen.brownColor,
                fontSize: 13,
                height: 1.6,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ORTAK ALT EKRAN BİLEŞENLERİ

class _ProfileSubPage extends StatelessWidget {
  final String title;
  final Widget child;

  const _ProfileSubPage({required this.title, required this.child});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: ProfileScreen.backgroundColor,
      appBar: AppBar(
        backgroundColor: ProfileScreen.backgroundColor,
        foregroundColor: ProfileScreen.brownColor,
        elevation: 0,
        title: Text(
          title,
          style: const TextStyle(
            color: ProfileScreen.brownColor,
            fontWeight: FontWeight.bold,
            fontSize: 18,
          ),
        ),
      ),
      body: child,
    );
  }
}

class _InformationCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;

  const _InformationCard({
    required this.label,
    required this.value,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          Icon(icon, color: ProfileScreen.brownColor, size: 23),
          const SizedBox(width: 13),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: const TextStyle(
                    color: ProfileScreen.brownColor,
                    fontSize: 11,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  value,
                  style: const TextStyle(
                    color: ProfileScreen.brownColor,
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileErrorState extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;

  const _ProfileErrorState({required this.message, required this.onRetry});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(25),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.error_outline_rounded,
              color: ProfileScreen.brownColor,
              size: 42,
            ),
            const SizedBox(height: 12),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(color: ProfileScreen.brownColor),
            ),
            const SizedBox(height: 15),
            OutlinedButton(
              onPressed: onRetry,
              child: const Text('Tekrar Dene'),
            ),
          ],
        ),
      ),
    );
  }
}

class _ProfileEmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String description;

  const _ProfileEmptyState({
    required this.icon,
    required this.title,
    required this.description,
  });

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, color: ProfileScreen.brownColor, size: 55),
            const SizedBox(height: 15),
            Text(
              title,
              style: const TextStyle(
                color: ProfileScreen.brownColor,
                fontWeight: FontWeight.bold,
                fontSize: 17,
              ),
            ),
            const SizedBox(height: 7),
            Text(
              description,
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: ProfileScreen.brownColor,
                fontSize: 13,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
